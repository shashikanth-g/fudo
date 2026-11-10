import { CravesFeedScope } from '../types';

let sessionScope: CravesFeedScope | null = null;

export function getSessionScope(): CravesFeedScope | null {
  return sessionScope;
}

export function setSessionScope(scope: CravesFeedScope): void {
  sessionScope = scope;
}

