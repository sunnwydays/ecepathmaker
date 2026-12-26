import { createContext, FC, ReactNode, useCallback, useContext, useEffect, useRef, useState } from "react";
import Announcement from "./Announcement";

export interface Notice {
  message: string;
  success?: boolean;
  action?: { label: string; onClick: () => void };
}

const NOTICE_MS = 4000;
// Undo needs time to be noticed and reached
const ACTION_MS = 8000;

const NoticeContext = createContext<(notice: Notice) => void>(() => {});

/** Tells the user something for a few seconds. A new message replaces the one on screen. */
// eslint-disable-next-line react-refresh/only-export-components
export const useNotify = () => useContext(NoticeContext);

export const NoticeProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const [notice, setNotice] = useState<(Notice & { id: number }) | null>(null);
  const count = useRef(0);
  const notify = useCallback((next: Notice) => setNotice({ ...next, id: ++count.current }), []);
  const duration = notice?.action ? ACTION_MS : NOTICE_MS;

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), duration);
    return () => clearTimeout(timer);
  }, [notice, duration]);

  return (
    <NoticeContext.Provider value={notify}>
      {children}
      {notice && (
        <Announcement
          key={notice.id}
          success={notice.success}
          duration={duration}
          action={
            notice.action && {
              label: notice.action.label,
              onClick: () => {
                setNotice(null);
                notice.action?.onClick();
              },
            }
          }
        >
          {notice.message}
        </Announcement>
      )}
    </NoticeContext.Provider>
  );
};
