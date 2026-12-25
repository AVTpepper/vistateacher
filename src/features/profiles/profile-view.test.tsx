import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ProfileView } from "@/features/profiles/profile-view";
import { ProfileTabProvider } from "@/features/profiles/profile-tab-context";
import type { ProfileView as ProfileViewData } from "@/lib/profiles/server";

vi.mock("@/features/network/follow-button", () => ({
  FollowButton: () => <button type="button">Request sent</button>,
}));

vi.mock("@/features/profiles/profile-tabs", () => ({
  ProfileTabs: () => <div data-testid="profile-tabs" />,
}));

const profile = {
  uid: "educator",
  displayName: "Marlena Kulasinska",
  professionalRoles: ["School leader"],
  gradeLevel: "College / University",
  subjects: ["Arts"],
  languages: ["English"],
  country: "Denmark",
  city: "Copenhagen",
  school: "Vista School",
  yearsOfExperience: 12,
  bio: "A short professional bio.",
  website: null,
  interests: ["Leadership"],
  photoURL: null,
  coverImageURL: null,
  coverTheme: "warm-sunset" as const,
  role: "educator" as const,
  isVerified: false,
  connectionCount: 1,
  resourceCount: 99,
  postCount: 99,
  status: "active" as const,
  createdAt: null,
  updatedAt: null,
};

function data(
  connectionStatus: ProfileViewData["connectionStatus"],
): ProfileViewData {
  return {
    profile,
    joinedLabel: "August 2026",
    plan: "free",
    contactDetails: null,
    isOwner: false,
    connectionStatus,
    connectionDirection: connectionStatus === "pending" ? "outgoing" : null,
    canMessage: connectionStatus === "accepted",
    canViewOnlineStatus: false,
    isOnline: false,
  };
}

const commonProps = {
  postCount: 5,
  posts: [],
  resourceCount: 2,
  resources: [],
  viewer: {
    uid: "viewer",
    displayName: "Viewer",
    photoURL: null,
  },
};

function renderProfile(connectionStatus: ProfileViewData["connectionStatus"]) {
  return render(
    <ProfileTabProvider initialTab="about">
      <ProfileView {...commonProps} data={data(connectionStatus)} />
    </ProfileTabProvider>,
  );
}

describe("ProfileView", () => {
  it("uses visible content counts, links every stat, and disables messaging while disconnected", () => {
    renderProfile("pending");

    expect(
      screen.getByRole("link", {
        name: "View Marlena Kulasinska's connections",
      }),
    ).toHaveAttribute(
      "href",
      "/network?view=connections&uid=educator&scope=shared",
    );
    expect(
      screen.getByRole("button", {
        name: "View Marlena Kulasinska's resources",
      }),
    ).toHaveTextContent(/2\s*Resources/);
    expect(
      screen.getByRole("button", {
        name: "View Marlena Kulasinska's posts",
      }),
    ).toHaveTextContent(/5\s*Posts/);

    const message = screen.getByRole("button", { name: "Message" });
    expect(message).toBeDisabled();
    expect(message).toHaveAttribute(
      "title",
      "Messaging is unavailable. This teacher may accept messages from connections only.",
    );
  });

  it("returns guests to this educator after signing in", () => {
    renderProfile(null);
    for (const name of ["Sign in to connect", "Sign in to message"]) {
      expect(screen.getByRole("link", { name })).toHaveAttribute(
        "href",
        "/sign-in?returnTo=%2Fprofile%2Feducator",
      );
    }
  });

  it("enables the message link once the relationship is accepted", () => {
    renderProfile("accepted");

    expect(screen.getByRole("link", { name: "Message" })).toHaveAttribute(
      "href",
      "/messages?compose=educator",
    );
  });
});
