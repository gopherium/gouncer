// SPDX-License-Identifier: Apache-2.0

package authkit_test

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gopherium/gouncer/authkit"
	"github.com/gopherium/gouncer/authkit/testkit"
	"github.com/gopherium/gouncer/avatar"
)

// identityAnswers signs the default test user in under cfg and returns the login and the session answer by name.
func identityAnswers(t *testing.T, cfg authkit.Config) map[string]*httptest.ResponseRecorder {
	t.Helper()
	store := testkit.NewStore()
	addAdaAs(t, store, "admin")
	cfg.Store = store
	handler := capabilityServer(cfg)
	login := signedIn(t, handler)
	session := getSigned(t, handler, "/api/auth/session", sessionCookie(t, login, testCookieName))
	return map[string]*httptest.ResponseRecorder{"login": login, "session": session}
}

func TestLoginAndSessionCarryTheAvatarOfTheUser(t *testing.T) {
	t.Parallel()

	gravatarOptions := avatar.Options{
		Mode: avatar.ModeGravatar, Default: avatar.DefaultIdenticon, Rating: avatar.RatingPG,
	}
	capabilities := roleTable{"admin": {"events.manage"}}
	cases := []struct {
		name         string
		options      avatar.Options
		size         int
		capabilities authkit.CapabilitySource
		wantSize     int
	}{
		{name: "initials under the zero options", size: 48, wantSize: 48},
		{name: "initials", options: avatar.Options{Mode: avatar.ModeInitials}, size: 48, wantSize: 48},
		{name: "Gravatar", options: gravatarOptions, size: 48, wantSize: 48},
		{name: "Gravatar when no size is given", options: gravatarOptions, wantSize: avatar.DefaultSize},
		{name: "beside capabilities", options: gravatarOptions, size: 48, capabilities: capabilities, wantSize: 48},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()

			answers := identityAnswers(t, authkit.Config{
				Capabilities: tc.capabilities, Avatars: &tc.options, AvatarSize: tc.size,
			})

			for name, recorder := range answers {
				t.Run(name, func(t *testing.T) {
					wantAvatars(t, []userBody{decodeBody[userBody](t, recorder)}, tc.wantSize, tc.options)
				})
			}
		})
	}
}

func TestLoginAndSessionCarryNoAvatarWhenAvatarsAreOffOrUnset(t *testing.T) {
	t.Parallel()

	for name, options := range map[string]*avatar.Options{
		"off":   {Mode: avatar.ModeOff},
		"unset": nil,
	} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()

			answers := identityAnswers(t, authkit.Config{Avatars: options, AvatarSize: 48})

			for name, recorder := range answers {
				if address, ok := decodeBody[map[string]json.RawMessage](t, recorder)["avatar"]; ok {
					t.Errorf("%s avatar = %s, want the key absent", name, address)
				}
			}
		})
	}
}

func TestAvatarOptionsHoldAsTheHandlersWereBuilt(t *testing.T) {
	t.Parallel()

	store := testkit.NewStore()
	addAda(t, store)
	options := avatar.Options{Mode: avatar.ModeGravatar}
	handler := capabilityServer(authkit.Config{Store: store, Avatars: &options, AvatarSize: 48})
	options.Mode = avatar.ModeOff

	recorder := signedIn(t, handler)

	wantAvatars(t, []userBody{decodeBody[userBody](t, recorder)}, 48, avatar.Options{Mode: avatar.ModeGravatar})
}

func TestActivateAnswersTheAvatarOfTheActivatedAccount(t *testing.T) {
	t.Parallel()

	service, store, _ := invites(authkit.InvitesConfig{})
	token, err := service.Invite(t.Context(), "maria@example.com", "Maria Perez", "member")
	if err != nil {
		t.Fatalf("Invite() error = %v, want nil", err)
	}
	options := avatar.Options{Mode: avatar.ModeGravatar}
	invitations := authkit.NewInvitations(authkit.InvitationsConfig{
		Invites:       service,
		Sessions:      authkit.New(authkit.Config{Store: store, Avatars: &options, AvatarSize: 48}),
		ActivationURL: testActivationURL,
	})

	recorder := activate(t, http.HandlerFunc(invitations.Activate), token.Token, testPassword)

	wantOK(t, recorder)
	wantAvatars(t, []userBody{decodeBody[userBody](t, recorder)}, 48, options)
}
