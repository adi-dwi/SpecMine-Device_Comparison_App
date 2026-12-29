// Where to go after signing in: the page that sent the visitor to the login form.
const getRedirectPath = (from) => {
  if (!from?.pathname) return "/";
  return `${from.pathname}${from.search ?? ""}${from.hash ?? ""}`;
};

export { getRedirectPath };
