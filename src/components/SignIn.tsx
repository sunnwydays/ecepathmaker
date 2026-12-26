import { FC } from "react";
import { useNotify } from "./info/Notices";
import { LogIn, LogOut } from "lucide-react";
import { iconButton } from "../styles/ui";
import { signInGoogle, signOut } from "../firebase/auth";
import { useAuth } from "../contexts/AuthContext";

const SignIn: FC = () => {
  const { signedIn } = useAuth();

  const notify = useNotify();

  // What happens to the plan is up to the account sync (useAccountSync)
  const signIn = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();

    try {
      await signInGoogle();
      notify({ success: true, message: "Signed in" });
    } catch (err) {
      console.error("Failed to sign in:", err);
      notify({ success: false, message: "Could not sign in" });
    }
  };

  const handleSignOut = async () => {
    notify(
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
    </div>
  );
};

export default SignIn;
