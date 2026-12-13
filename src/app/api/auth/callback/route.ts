export function GET(request: Request) {
  const callback = new URL(request.url);
  callback.pathname = '/auth/callback';
  return Response.redirect(callback);
}
