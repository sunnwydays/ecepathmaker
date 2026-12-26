import { FC, useEffect, useState } from "react";
import Announcement from "./info/Announcement";
import { LogIn, LogOut } from "lucide-react";
import { iconButton } from "../styles/ui";
import { signInGoogle, signOut } from "../firebase/auth";
import { useAuth } from "../contexts/AuthContext";
import { useLayoutContext } from "./layout/Layout";
import { getCurriculum } from "../requirements/curricula";
import { applyCourseUpdates, refreshDependencies } from "../utils/applyCourseUpdates";
import { restoreGrid } from "../utils/emptyGrid";
import { loadCourses, loadCoursesOnGrid, loadCoursesVersion, loadCurriculum, loadShowSixth, loadCoursesUsed, loadDependencies, loadLayouts, loadMagellanEntered, loadMagellanYears, loadTheme } from "../firebase/firestore";

const SignIn: FC = () => {
  const { signedIn } = useAuth();

  const { 
    setSavedLayouts,
    setCourses,
    setCoursesUsed,
    setCoursesOnGrid,
    setDependencies,
    setCurriculumId,
    setShowSixth,
    setCoursesVersion,
    setMagellanYears,
    setMagellanEntered,
  } = useLayoutContext();

  const [notice, setNotice] = useState<{ success: boolean; message: string } | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2000);
    return () => clearTimeout(timer);
  }, [notice]);

  const signIn = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();

    try {
      const result = await signInGoogle();
      const user = result.user;
      // Fetch everything in parallel
      const [
        remoteSavedLayouts,
        remoteCourses,
        remoteCoursesUsed,
        remoteCoursesOnGrid,
        remoteDependencies,
        remoteTheme,
        remoteCurriculum,
        remoteShowSixth,
        remoteCoursesVersion,
        remoteMagellanYears,
        remoteMagellanEntered,
      ] = await Promise.all([
        loadLayouts(user.uid),
        loadCourses(user.uid),
        loadCoursesUsed(user.uid),
        loadCoursesOnGrid(user.uid),
        loadDependencies(user.uid),
        loadTheme(user.uid),
        loadCurriculum(user.uid),
        loadShowSixth(user.uid),
        loadCoursesVersion(user.uid),
        loadMagellanYears(user.uid),
        loadMagellanEntered(user.uid),
      ]);

      // Apply loaded data only if available
      if (remoteSavedLayouts?.length) setSavedLayouts(remoteSavedLayouts);
      // Remote courses go through any course list updates they have not received
      let dependencies = remoteDependencies;
      if (Object.keys(remoteCourses ?? {}).length) {
        const updated = applyCourseUpdates({
          courses: remoteCourses,
          coursesUsed: remoteCoursesUsed ?? {},
          version: remoteCoursesVersion || 0,
        });
        setCourses(updated.courses);
        if (Object.keys(remoteCoursesUsed ?? {}).length) setCoursesUsed(updated.coursesUsed);
        setCoursesVersion(updated.version);
        dependencies = refreshDependencies(
          updated.upserted,
          updated.courses,
          updated.coursesUsed,
          remoteDependencies ?? new Map()
        );
      }
      if (Object.keys(remoteCoursesOnGrid ?? {}).length) setCoursesOnGrid(restoreGrid(remoteCoursesOnGrid));
      if (dependencies?.size) setDependencies(dependencies);
      if (remoteCurriculum) setCurriculumId(getCurriculum(remoteCurriculum).id);
      if (remoteShowSixth) setShowSixth(true);
      if (remoteMagellanYears) setMagellanYears(remoteMagellanYears);
      if (remoteMagellanEntered) setMagellanEntered(remoteMagellanEntered);
      if (remoteTheme) {
        if (remoteTheme == 'dark') {
          document.documentElement.classList.add('dark');
          localStorage.setItem('theme', 'dark');
        } else {
          document.documentElement.classList.remove('dark');
          localStorage.setItem('theme', 'light');
        }
      }

      setNotice({ success: true, message: "Signed in" });
    } catch (err) {
      console.error("Failed to sign in or load user data:", err);
      setNotice({ success: false, message: "Could not sign in" });
    }
  };

  const handleSignOut = async () => {
    setNotice(
      (await signOut())
        ? { success: true, message: "Signed out" }
        : { success: false, message: "Could not sign out" }
    );
  };

  return (
    <div>
      <button
        onClick={signedIn ? handleSignOut : signIn}
        aria-label={signedIn ? "Sign out" : "Sign in with Google"}
        className={iconButton}
      >
        {signedIn ? <LogOut className="size-5" /> : <LogIn className="size-5" />}
      </button>
      {notice && <Announcement success={notice.success}>{notice.message}</Announcement>}
    </div>
  );
};

export default SignIn;
