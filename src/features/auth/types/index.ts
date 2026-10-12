import { Session, User } from '@supabase/supabase-js';
import { AccountType, Profile } from '@/types/database';

export interface AuthState {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  onboarded: boolean;
}

export interface SignUpParams {
  email: string;
  password: string;
  accountType: AccountType;
}

export interface LogInParams {
  email: string;
  password: string;
}

export interface ProfileSetupParams {
  username: string;
  displayName: string;
  bio?: string;
}

export interface AuthContextValue extends AuthState {
  signUp: (params: SignUpParams) => Promise<{ user: User | null; session: Session | null }>;
  logIn: (params: LogInParams) => Promise<{ user: User | null; session: Session | null }>;
  logOut: () => Promise<void>;
  completeProfileSetup: (params: ProfileSetupParams) => Promise<Profile>;
  refreshSession: () => Promise<void>;
}
