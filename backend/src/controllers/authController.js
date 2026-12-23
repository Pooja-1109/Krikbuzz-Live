export async function signup(req, res, next) {
  try {
    const result = await req.app.locals.authService.signup(req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const result = await req.app.locals.authService.login(req.body);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export function me(req, res) {
  res.status(200).json({ user: req.app.locals.authService.getMe(req.user) });
}
