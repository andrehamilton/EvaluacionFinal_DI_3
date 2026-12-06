import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const roleGuard: CanActivateFn = (route) => {
  const roles = route.data['roles'] as string[] | undefined;
  if (roles && inject(AuthService).tieneRol(roles)) return true;
  return inject(Router).createUrlTree(['/dashboard']);
};
