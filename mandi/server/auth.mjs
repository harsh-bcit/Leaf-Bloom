export async function getRequestIdentity(req) {
  const authorization = req.headers.authorization;
  if (authorization === undefined) return { role: 'guest', userId: null };
  if (typeof authorization !== 'string' || !/^Bearer \S+$/.test(authorization)) {
    throw new Error('Invalid authorization header');
  }

  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Supabase auth configuration missing');

  const headers = { apikey: key, Authorization: authorization, Accept: 'application/json' };
  const userResponse = await fetch(`${url}/auth/v1/user`, {
    headers,
    signal: AbortSignal.timeout(15000),
  });
  if (!userResponse.ok) throw new Error('Invalid or expired session');
  const user = await userResponse.json();
  if (!user?.id) throw new Error('Invalid or expired session');

  const roleResponse = await fetch(
    `${url}/rest/v1/user_roles?user_id=eq.${encodeURIComponent(user.id)}&select=role`,
    { headers, signal: AbortSignal.timeout(15000) }
  );
  if (!roleResponse.ok) throw new Error('Unable to verify user role');
  const rows = await roleResponse.json();
  const role = rows[0]?.role;
  if (!['owner', 'admin', 'merchant', 'consumer'].includes(role)) {
    throw new Error('User role not assigned');
  }
  return { role, userId: user.id };
}

export async function getRequestRole(req) {
  const identity = await getRequestIdentity(req);
  return identity.role;
}
