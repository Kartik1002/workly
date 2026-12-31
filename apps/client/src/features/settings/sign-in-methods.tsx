// Connects and disconnects Google and GitHub accounts.

"use client";

import { OAUTH_PROVIDER_NAMES, OAUTH_PROVIDERS, type OAuthProvider, type SignInMethods as Methods } from "@workly/shared";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { FormField } from "@/components/shared/fields";
import { Notice } from "@/components/shared/notice";
import { Panel } from "@/components/shared/page";
import { ErrorState, LoadingRows } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ChangePasswordForm } from "@/features/auth/change-password-form";
import { ProviderIcon } from "@/features/auth/provider-icon";
import { useConnectAccount, useDisconnectAccount, useSignInMethods } from "@/hooks/use-session";
import { formatTimestampDate } from "@/lib/dates";
import { readOAuthResult, readProvider } from "@/lib/oauth-result";
import { ApiClientError } from "@/services/api-client";

function ConnectDialog({ provider, hasPassword, onClose }: { provider: OAuthProvider; hasPassword: boolean; onClose: () => void }) {
  const connect = useConnectAccount(provider);
  const [password, setPassword] = useState("");
  const name = OAUTH_PROVIDER_NAMES[provider];
  const isBusy = connect.isPending || connect.isSuccess;
  const { error } = connect;
  const message = (error instanceof ApiClientError && error.details?.[0]?.message) || error?.message;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form
          method="post"
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            connect.mutate(hasPassword ? password : undefined);
          }}
        >
          <DialogHeader>
            <DialogTitle>Connect {name}</DialogTitle>
            <DialogDescription>You can then sign in with {name}. Your role in Workly stays the same.</DialogDescription>
          </DialogHeader>
          {hasPassword ? (
            <FormField label="Current password" error={message} hint="Confirms that it is you">
              {(field) => <Input {...field} type="password" autoComplete="current-password" autoFocus value={password} onChange={(event) => setPassword(event.target.value)} />}
            </FormField>
          ) : (
            message && <Notice tone="error">{message}</Notice>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={isBusy || (hasPassword && !password)}>{isBusy ? `Opening ${name}…` : `Continue to ${name}`}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ConnectResult({ connected }: { connected: Methods["connected"] }) {
  const params = useSearchParams();
  const failure = readOAuthResult(params);
  if (failure) return <Notice tone={failure.isCancelled ? "neutral" : "error"} className="mx-4 mb-3">{failure.message}</Notice>;
  const provider = readProvider(params.get("connected"));
  // The address keeps its text after disconnecting again, so the list decides.
  if (!provider || !connected.some((account) => account.provider === provider)) return null;
  return <Notice tone="success" className="mx-4 mb-3">{OAUTH_PROVIDER_NAMES[provider]} is connected. You can now sign in with it.</Notice>;
}

function ConnectedAccounts({ methods: { hasPassword, available, connected } }: { methods: Methods }) {
  const disconnect = useDisconnectAccount();
  const [toConnect, setToConnect] = useState<OAuthProvider>();
  const [toDisconnect, setToDisconnect] = useState<OAuthProvider>();
  const isOnlyMethod = !hasPassword && connected.length === 1;
  const shown = OAUTH_PROVIDERS.filter((provider) => available.includes(provider) || connected.some((item) => item.provider === provider));

  if (shown.length === 0) return <p className="px-4 pb-4 text-sm text-muted-foreground">Google and GitHub sign-in are not set up here.</p>;
  return (
    <>
      <Suspense><ConnectResult connected={connected} /></Suspense>
      <ul className="divide-y border-t">
        {shown.map((provider) => {
          const account = connected.find((item) => item.provider === provider);
          const name = OAUTH_PROVIDER_NAMES[provider];
          return (
            <li key={provider} className="flex items-center gap-3 px-4 py-3 text-sm">
              <ProviderIcon provider={provider} />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {account ? `${account.email}, connected ${formatTimestampDate(account.connectedAt)}` : "Not connected"}
                </span>
              </span>
              {account ? (
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={`Disconnect ${name}`}
                  disabled={isOnlyMethod}
                  title={isOnlyMethod ? "This is your only way to sign in" : undefined}
                  onClick={() => setToDisconnect(provider)}
                >
                  Disconnect
                </Button>
              ) : (
                <Button variant="outline" size="sm" aria-label={`Connect ${name}`} onClick={() => setToConnect(provider)}>Connect</Button>
              )}
            </li>
          );
        })}
      </ul>
      {toConnect && <ConnectDialog provider={toConnect} hasPassword={hasPassword} onClose={() => setToConnect(undefined)} />}
      {toDisconnect && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setToDisconnect(undefined)}
          title={`Disconnect ${OAUTH_PROVIDER_NAMES[toDisconnect]}?`}
          description="You can no longer sign in with it. You can connect it again later."
          confirmLabel="Disconnect"
          isPending={disconnect.isPending}
          onConfirm={() => disconnect.mutate(toDisconnect, { onSettled: () => setToDisconnect(undefined) })}
        />
      )}
    </>
  );
}

export function SignInMethods() {
  const { data: methods, error, refetch } = useSignInMethods();
  const state = error ? <ErrorState error={error} onRetry={() => void refetch()} /> : <LoadingRows rows={2} />;

  return (
    <>
      <Panel title="Connected accounts" description="Sign in with Google or GitHub instead of your password.">
        {methods ? <ConnectedAccounts methods={methods} /> : state}
      </Panel>
      {methods && (
        <Panel title="Password" description={methods.hasPassword ? "Changing it signs you out on your other devices." : undefined}>
          {methods.hasPassword ? (
            <ChangePasswordForm />
          ) : (
            <p className="px-4 pb-4 text-sm text-muted-foreground">You sign in without a password. An administrator can set one for you.</p>
          )}
        </Panel>
      )}
    </>
  );
}
