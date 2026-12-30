import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { changePassword, login, logout } from "@/services/session.service";

// These do not use useAppMutation: refreshing every query makes no sense while signing in or out.

/** Without a toast: the form shows the error next to the fields. */
export function useLogin() {
  return useMutation({ mutationFn: login });
}

export function useLogout() {
  return useMutation({
    mutationFn: logout,
    // A full page load clears the cached data of the person who signed out.
    onSuccess: () => window.location.replace("/login"),
    onError: (error) => toast.error(`You are still signed in. ${error.message}`),
  });
}

export function useChangePassword() {
  return useMutation({ mutationFn: changePassword });
}
