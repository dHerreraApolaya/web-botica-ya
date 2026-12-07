import type { UserAccessAdapter } from '../domain/User';
import { identitySession } from './identitySession';

export const httpUserAdapter: UserAccessAdapter = {
  login: (input) => identitySession.login(input),
  register: (input) => identitySession.register(input),
};
