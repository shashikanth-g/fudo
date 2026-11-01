import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { Profile } from '@/types/database';
import {
  changePassword,
  deleteMyAccount,
  updateMyProfile,
  UpdateMyProfileParams,
} from '../api';

/**
 * Mutation hook for updating current user's profile attributes.
 * Automatically invalidates profile and all related views displaying user profile data.
 */
export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const { user } = useSession();
  const userId = user?.id;

  return useMutation<Profile, Error, UpdateMyProfileParams>({
    mutationFn: (params: UpdateMyProfileParams) => updateMyProfile(params),
    onSuccess: updatedProfile => {
      if (userId) {
        queryClient.setQueryData(['profile', userId], updatedProfile);
        queryClient.invalidateQueries({ queryKey: ['profile', userId] });
      }
      // Invalidate every query that displays reviewer / owner / user profile data
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['places'] });
      queryClient.invalidateQueries({ queryKey: ['place-reviews'] });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      queryClient.invalidateQueries({ queryKey: ['admin-owners'] });
      queryClient.invalidateQueries({ queryKey: ['admin-claims'] });
      queryClient.invalidateQueries({ queryKey: ['admin-actions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-suggestions'] });
      queryClient.invalidateQueries({ queryKey: ['owner-places'] });
    },
  });
}

/**
 * Mutation hook for changing password via Supabase Auth.
 */
export function useChangePassword() {
  return useMutation<void, Error, string>({
    mutationFn: (newPassword: string) => changePassword(newPassword),
  });
}

/**
 * Mutation hook for account deletion.
 * Clears react-query cache and local AsyncStorage, then signs out.
 */
export function useDeleteMyAccount() {
  const queryClient = useQueryClient();
  const { logOut } = useSession();

  return useMutation<void, Error, string>({
    mutationFn: async (confirmText: string) => {
      await deleteMyAccount(confirmText);
    },
    onSuccess: async () => {
      queryClient.cancelQueries();
      queryClient.clear();
      try {
        await AsyncStorage.clear();
      } catch {
        // Best-effort local storage clearing
      }
      await logOut();
    },
  });
}
