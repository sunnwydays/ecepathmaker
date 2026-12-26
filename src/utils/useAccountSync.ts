import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useNotify } from "../components/info/Notices";
import { useAuth } from "../contexts/AuthContext";
import { loadAccount, saveAccount } from "../firebase/firestore";
import {
  Account, combine, decide, gridCodes, hasRoom, onlyOlderCopy, Plan, SyncRecord, toPlan,
} from "./accountSync";

const RECORD_KEY = "accountSync";
const REREAD_MS = 60_000;

const readRecord = (): SyncRecord | null => {
  try {
    return JSON.parse(localStorage.getItem(RECORD_KEY) ?? "null");
  } catch {
    return null;
  }
};

const toText = (value: unknown) =>
  JSON.stringify(value, (_, v) => (v instanceof Map || v instanceof Set ? [...v] : v));

/** A plan with each field written out, as some changes edit the old objects in place */
const snapshot = (plan: Plan) => ({
  plan,
  texts: Object.fromEntries(Object.entries(plan).map(([key, value]) => [key, toText(value)])),
});

const applyTheme = (theme: string) => {
  const dark = theme === "dark";
  document.documentElement.classList.toggle("dark", dark);
  localStorage.setItem("theme", dark ? "dark" : "light");
};

/** The question to the user when both sides have a plan of their own */
export interface Conflict {
  uid: string;
  account: Account;
  mine: Plan;
  theirs: Plan;
  changedAt: number | null;
}

/**
 * Keeps the plan and the signed-in account the same. Nothing is written before
 * the account has been read, so an older plan cannot overwrite a newer one.
 */
export const useAccountSync = (plan: Plan, show: (plan: Plan) => void) => {
  const uid = useAuth().user?.uid;
  const notify = useNotify();
  const [conflict, setConflict] = useState<Conflict | null>(null);

  const [initial] = useState(() => ({ last: snapshot(plan), record: readRecord() }));
  const last = useRef(initial.last); // the newest plan
  // Also in memory: another tab writing localStorage must not change what this one knows
  const record = useRef(initial.record);
  const syncing = useRef<string | null>(null); // whom changes are written for
  const run = useRef(0); // only the newest sync acts
  const lookedAt = useRef(0); // when the account was last read
  const reading = useRef(false);
  const asking = useRef(false);
  const settled = useRef(0); // syncs that got as far as matching the two
  const edits = useRef(0);
  const pending = useRef(0); // writes under way
  const failed = useRef(false); // a write was rejected: send everything next time
  const warned = useRef(false);
  const sent = useRef(new Set<number>());

  const keepRecord = (next: SyncRecord) => {
    record.current = next;
    localStorage.setItem(RECORD_KEY, JSON.stringify(next));
  };

  const write = (user: string, changes: Partial<Plan>, done?: () => void) => {
    const updatedAt = Math.max(Date.now(), ...[...sent.current].map((t) => t + 1));
    const newest = last.current.plan;
    // The courses go with their version. With an older one, the next device
    // would update them again, over what was edited since.
    const versioned = changes.courses
      ? { ...changes, coursesVersion: newest.coursesVersion }
      : changes;
    const data = failed.current ? newest : versioned;
    const [match, edit] = [settled.current, edits.current];
    failed.current = false;
    sent.current.add(updatedAt);
    pending.current++;
    saveAccount(user, data, updatedAt).then(
      () => {
        pending.current--;
        done?.();
        const known = record.current;
        // A later sync knows better than this write
        if (match !== settled.current || known?.uid !== user) return;
        const all = !pending.current && !failed.current && edit === edits.current;
        keepRecord({ ...known, seen: updatedAt, changedAt: all ? null : known.changedAt });
      },
      (err) => {
        pending.current--;
        failed.current = true;
        console.error("Failed to save to the account:", err);
        if (warned.current) return;
        warned.current = true;
        notify({ message: "Could not save to your account. Your plan is still saved on this device" });
      }
    );
  };

  /** Puts a plan on screen without it counting as a change of the user */
  const adopt = (next: Plan) => {
    if (next === last.current.plan) return;
    last.current = snapshot(next);
    flushSync(() => show(next));
  };

  /** The two match from here on, apart from what `save` still has to bring over */
  const settle = (user: string, seen: number, next: Plan, save: boolean, done?: () => void) => {
    settled.current++;
    failed.current = false;
    adopt(next);
    keepRecord({ uid: user, seen, changedAt: save ? Date.now() : null });
    syncing.current = user;
    if (save) write(user, next, done);
  };

  const sync = async (user: string) => {
    const mineRun = ++run.current;
    syncing.current = null;
    reading.current = true;
    lookedAt.current = Date.now();
    try {
      const account = await loadAccount(user);
      if (mineRun !== run.current) return;

      // An account at one of our own writes has nothing we do not know
      if (account && record.current?.uid === user && sent.current.has(account.updatedAt)) {
        keepRecord({ ...record.current, seen: account.updatedAt });
      }
      const mine = last.current.plan;
      const known = record.current;
      const met = known?.uid === user;
      const theirs = account && toPlan(account, mine);
      const older = !!account && onlyOlderCopy(account, known, user);
      const decision = decide(mine, account, known, user);
      if (!met && account?.theme) applyTheme(account.theme);

      if (decision === "ask") {
        asking.current = true;
        setConflict({
          uid: user,
          account: account!,
          mine,
          theirs: theirs!,
          changedAt: known?.changedAt ?? null,
        });
      } else if (decision === "upload") {
        const next = theirs && !older ? combine(mine, theirs) : mine;
        settle(user, account?.updatedAt ?? 0, next, true, () => {
          if (met || !gridCodes(next.coursesOnGrid).length) return;
          notify({ success: true, message: "Your plan is now saved in your account" });
        });
      } else if (decision === "download") {
        const next = older ? theirs! : combine(theirs!, mine);
        settle(user, account!.updatedAt, next, next !== theirs);
        if (met) {
          notify({ success: true, message: "Loaded the latest plan from your account" });
        } else if (gridCodes(next.coursesOnGrid).length) {
          notify({ success: true, message: "Loaded the plan from your account" });
        }
      } else {
        settled.current++;
        syncing.current = user;
      }
    } catch (err) {
      if (mineRun !== run.current) return;
      console.error("Failed to read the account:", err);
      notify({ message: "Could not reach your account. Your plan is still saved on this device" });
    } finally {
      if (mineRun === run.current) reading.current = false;
    }
  };

  // A change made by the user (or by the app for them). Runs before anything
  // else can, so a sync never decides with a plan that is out of date.
  useLayoutEffect(() => {
    const before = last.current;
    const keys = (Object.keys(plan) as (keyof Plan)[]).filter((k) => plan[k] !== before.plan[k]);
    if (!keys.length) return;
    last.current = snapshot(plan);
    // A new object with the same content is not a change
    const changed = keys.filter((k) => last.current.texts[k] !== before.texts[k]);
    if (!changed.length) return;

    edits.current++;
    const known = record.current;
    if (!known) return;
    const stored = readRecord();
    keepRecord({ ...known, changedAt: Date.now() });
    const user = syncing.current;
    if (!user) return;
    // Another tab has saved since this one last looked: look before writing
    if (stored?.uid === user && stored.seen !== known.seen) void sync(user);
    else write(user, Object.fromEntries(changed.map((k) => [k, plan[k]])));
  });

  /** Whatever a sync was doing no longer counts */
  const stop = () => {
    run.current++;
    syncing.current = null;
    reading.current = false;
    asking.current = false;
    setConflict(null);
  };

  // Page open, sign in, sign out, and coming back to the page
  useEffect(() => {
    if (!uid) return;
    const look = () => {
      if (document.visibilityState !== "visible" || reading.current || asking.current) return;
      // Switching to Magellan and back all the time does not need a read each
      // time, unless another tab has saved since or the last read failed
      const fresh = syncing.current && Date.now() - lookedAt.current < REREAD_MS;
      if (fresh && readRecord()?.seen === record.current?.seen) return;
      void sync(uid);
    };
    void sync(uid);
    document.addEventListener("visibilitychange", look);
    window.addEventListener("focus", look);
    window.addEventListener("online", look);
    return () => {
      document.removeEventListener("visibilitychange", look);
      window.removeEventListener("focus", look);
      window.removeEventListener("online", look);
      stop();
    };
    // sync and stop only use refs and stable setters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  const pick = (side: "device" | "account") => {
    if (!conflict) return;
    const { uid: user, account, theirs } = conflict;
    const mine = last.current.plan;
    const device = side === "device";
    const [keep, other] = device ? [mine, theirs] : [theirs, mine];
    const room = hasRoom(keep, other);
    asking.current = false;
    setConflict(null);
    settle(user, account.updatedAt, combine(keep, other, device ? "My account" : "This device"), true);
    const done = device ? "Kept this device's plan" : "Loaded your account's plan";
    notify({ success: true, message: room ? `${done}. The other one is in Saved plans` : done });
  };

  return { conflict, pick };
};
