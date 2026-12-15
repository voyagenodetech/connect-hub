type ClerkRoleMetadata = {
  publicMetadata?: Record<string, unknown>;
  privateMetadata?: Record<string, unknown>;
};

/** Admin authorization is based on Clerk metadata read from the server. */
export function hasAdminRole(user: ClerkRoleMetadata | null | undefined) {
  return (
    user?.publicMetadata?.role === "admin" ||
    user?.privateMetadata?.role === "admin"
  );
}
