# @gopherium/react-auth

Session authentication for React apps backed by gouncer's authkit.

## Entry points

- `@gopherium/react-auth` is the headless core: the auth API client,
  `useSession`, `useLogout`, `sessionQueryKey`, the slot-based
  `AuthGate`, `createAuthQueryClient`, `isSessionRevoked`, and
  `catalogFor`, which answers the `es-ES` and `fr-FR` catalogues of the
  text domain `DOMAIN`.
- `@gopherium/react-auth/admin` is the user administration API client.
- `@gopherium/react-auth/wpds` renders the WordPress Design System UI:
  `LoginScreen` (brand prop), `AccountPanel`, `usersMenuItem`, the
  Users row in the menu's Manage group,
  `SetupCodeStep`, which asks for the one-time setup code as Jenkins'
  "Unlock Jenkins" does, and `SetupAccountStep`, the account rows of
  WordPress's installer with its password strength meter, and
  `PasswordField` with `usePasswordField`, that step's password row for
  any form that sets a password. Import
  `@gopherium/react-auth/wpds/style.css` alongside it.
- `@gopherium/react-auth/wpds/account` holds `AccountMenuItems`, the
  Log out row of the Account menu in godmin's bar. It is its own entry,
  so the sign in screens never need godmin.
- `@gopherium/react-auth/wpds/users` is the Users page on WordPress
  DataViews: `UsersPage`, `usersListDefaults`, the view it opens on as
  data for godmin's `useListView`, `RoleSelect`, the role menu with the
  fewest capabilities first, `roleLabelOf`, `errorMessageOf`, the words
  a failed account write shows, in a toast or inside the dialog that
  stays open, and `addUserErrorMessageOf`, the words a failed Add User
  shows. It is its own entry, so an app that only signs people in never
  resolves its peers.
- `@gopherium/react-auth/testing` is the msw harness: `server`,
  `installTestEnvironment`, `seedSession`, `defaultUser`, and canned
  handlers for the auth endpoints.

## Mount

```tsx
const client = createAuthQueryClient()

function Root() {
  return (
    <QueryClientProvider client={client}>
      <AuthGate loginScreen={(onLogin) => <LoginScreen brand="MyApp" onLogin={onLogin} />}>
        <App />
      </AuthGate>
    </QueryClientProvider>
  )
}
```

`createAuthQueryClient` keeps the id of the last account the session
answered. When the session answers a different account, also after a
sign-out or an expired session, it drops every other cached read
before the screens render for that account. `AuthGate` mounts its
children again for each signed-in account, so no screen below it keeps
what it held for the last one. The same account coming back keeps its
cached reads.

The drop needs the client `createAuthQueryClient` builds. Objects built
above the gate, such as the router, do not start afresh, so keep
account data out of route loaders. Keep account reads below `AuthGate`
too. A read mounted above it keeps showing its last answer until it
renders again, then turns pending. One that keeps its previous data as
placeholder data shows the last account's answer until the next one
lands. If a read must stay above the gate, such as the check for the
setup wizard, keep `AuthGate` in place while it reads again.

## Account menu

`AccountMenuItems` draws Log out, the one row it gives the `menu` of
godmin's `Frame.Bar` `account`. The session user carries an optional
`avatar`, the address of the reader's picture, which may be `null`. It
is there only when your server sends it, and Account shows the
reader's initials without it.

```tsx
function AdminBar() {
  const user = useSession().data

  return (
    <Frame.Bar
      account={user ? { name: user.name, avatarUrl: user.avatar ?? undefined, menu: <AccountMenuItems /> } : undefined}
    />
  )
}
```

- Log out signs out at once. The menu closes on the press, so a
  failure shows "Logout failed, please try again." in a toast, through
  godmin's `Toaster`.
- Log out stays disabled while a logout runs, also in a menu opened
  again.
- An app's own log out control passes the same kind of callback to
  `useLogout(onLogoutFailure)`. It runs also once the control unmounted,
  and before the `mutations.onError` your query client has.

## Links under the form

`LoginScreen`, `RequestResetScreen`, `ResetPasswordScreen` and
`SetPasswordScreen` take `links`, drawn centred under the form in every
state. The labels arrive translated, and no links draws nothing. Every
link carries `noopener noreferrer`, plus the `rel` you give it.

```tsx
<LoginScreen
  brand="MyApp"
  onLogin={onLogin}
  links={[
    { label: 'Terms of service', href: 'https://example.com/terms', rel: 'terms-of-service' },
    { label: 'Privacy policy', href: 'https://example.com/privacy', rel: 'privacy-policy' },
  ]}
/>
```

## Setup wizard rows

`SetupAccountStep` shows the wizard's own rows in `before`, above
Name, and in `after`, below Your Email. They line up with the step's
rows only when they use the same hooks:

- `className="gopherium-setup__row"` on each row.
- `render={<div />}` on `Field.Root`, so the row adds no gap of its
  own.
- `className="gopherium-setup__label"` on the row's label.
- `className="gopherium-setup__checkbox"` on a `CheckboxControl`.
- `className="gopherium-setup__help"` on a help line under the field.

A checkbox row is a plain `<div className="gopherium-setup__row">`
with a `Field.VisualLabel`, as the step's Confirm Password row is.

```tsx
<SetupAccountStep
  code={code}
  submitLabel="Install MyApp"
  onCreated={onCreated}
  before={
    <Field.Root className="gopherium-setup__row" render={<div />}>
      <Field.Label className="gopherium-setup__label">Site Title</Field.Label>
      <div>
        <Input value={title} onChange={(event) => setTitle(event.target.value)} />
      </div>
    </Field.Root>
  }
/>
```

## Password field

An Add User form takes the step's password row with WordPress's
"Generate password" button first. `labelPosition="top"` stacks each
label above its field as a godmin form does, where the installer's
default `side` puts it beside the field. Send `password.value` once
`password.ready` is true.

```tsx
function AddUserForm() {
  const password = usePasswordField({ length: 24, userInputs: [name, email] })

  return <PasswordField password={password} generateFirst labelPosition="top" readOnly={sending} />
}
```

`required` and `customValidity` take the shapes `@wordpress/ui`'s
`ValidatedInputControl` takes. `required` adds "(Required)" to the
label, through the message "%s (Required)" of `@wordpress/ui` in the
`default` domain, which godmin's catalogue translates. A message shows
under the field and its meter, in red with the warning icon, once the
field is left, an `invalid` event fires or the form's
`reportValidity()` runs. If the person empties a required field the
first time they are in it, leaving it shows no message. The message
shows when they try to send the form. The browser holds the form back
while a required field is empty or `customValidity` is `invalid`. Only
an `invalid` `customValidity` gives the field `aria-invalid`. When the
app sets a message after a send, it calls the form's
`reportValidity()` in an effect that runs after that render, so the
message shows at once.

An Add User form leaves `required` out, as WordPress's Add User shows
no "(required)" by the password it always generates. It catches an
empty password with `customValidity`, as it does for Email and Name.

```tsx
<PasswordField
  password={password}
  generateFirst
  labelPosition="top"
  customValidity={message === undefined ? undefined : { type: 'invalid', message }}
/>
```

## Users page

The app holds the view in its address with godmin's `useListView`, as
every other list does, and hands the page the result and its own words
as data. Its route keeps the view with `validateSearch: listSearch`.

```tsx
function UsersScreen() {
  const list = useListView<View>(usersListDefaults({ perPage: settings?.pageSize }))

  return (
    <UsersPage
      list={list}
      pageSizes={settings?.pageSizes}
      sizesFailed={settingsFailed}
      roleLabels={{ admin: __('Administrator'), member: __('Member') }}
      onAdd={() => navigate({ to: '/users/new' })}
    />
  )
}
```

- `onAdd` draws Add, named "Add user" for a screen reader, as an
  outline, neutral, compact button in the header, and at its default
  size in the empty list. Pass a press that goes to your create screen.
  No Add shows without it.
- An app with no page size setting passes a fixed `perPage` to
  `usersListDefaults`. The list shows as loading until it has a page
  size or `sizesFailed`.
- A row the server marks `editable: false`, and the reader's own row,
  offer no action.
- `errorMessages` gives words to the error codes only the app answers,
  from its server or its own transport. The codes authkit answers carry
  WordPress's words.
- `columns` adds a column after Role as data: a label and, for each
  account id, the text, the words a screen reader hears and an optional
  link element. Pass its id to `usersListDefaults` as well, to show it.
- `showAvatars={false}` drops the Avatar field when the site shows none.
- Change role and Resend invitation wait on their write for at most the
  `writeTimeout` of godmin's `AdminRoot`. Once it runs out, the dialog's
  signal fires and the request stops. On one account the dialog shows
  godmin's words for a write with no answer, and several close with
  one toast that counts them. The app sets the limit from its own
  settings, as `<AdminRoot writeTimeout={settings.writeTimeout}>`.
- A transport given to `configureAuthTransport` gets that signal as the
  last argument of `setUserRole` and `resendInvite`. Pass it to the
  request, so the request stops too. A transport that takes no signal
  still type checks, but its request keeps running, and the dialog
  ignores what it answers after the time limit.

## Consumer requirements

- `react` and `@tanstack/react-query` are peer dependencies; the app
  must own exactly one copy of each. With workspace or linked installs,
  add both to your bundler's dedupe list.
- The client calls same-origin `/api/auth/*` and `/api/users` paths. In
  development, proxy `/api` to your backend so the `__Host-` session
  cookie is first-party.
- `/wpds` needs the `@wordpress/ui` and `@wordpress/icons` peers.
- `/wpds/account` also needs `@gopherium/godmin`, in the window
  `/wpds/users` takes, and godmin's `Toaster` above the menu.
- `/wpds/users` also needs `@gopherium/godmin` 0.37,
  `@gopherium/gottext`, `@wordpress/dataviews`, `@wordpress/components`,
  `@wordpress/date` and `moment` 2.31.0 or a later 2.x, which godmin's
  dates entry imports. It needs godmin's `Toaster` above the page too,
  whose toasts show each name whole. The app loads the DataViews and
  components stylesheets, and `@gopherium/react-auth/wpds/style.css`,
  which clips a long email under the name and sizes `RoleSelect` on a
  phone. To translate the words of a search that finds nobody and the
  Close icon of a dialog, it also loads the catalogue godmin's
  `defaultDomainCatalogFor` returns into `DEFAULT_TEXT_DOMAIN`.
- `/testing` loads by `import` only. `installTestEnvironment` puts
  Node's `File` and `FormData` on the global, so under jsdom
  `new FormData(form)`, which a React form action calls, and
  `FileReader` on a `File` throw a `TypeError`, `XMLHttpRequest` sends
  a form or a `File` as placeholder text, and a `File` does not mix
  with a `Blob`.
- The account step loads zxcvbn, about 400 kB gzipped, as its own chunk
  the first time it renders. Vite reports that chunk as larger than
  500 kB.

## License

Apache-2.0. Copyright © 2026 Manuel 'SirLouen' Camargo.
