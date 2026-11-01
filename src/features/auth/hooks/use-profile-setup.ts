import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Profile } from '@/types/database';
import { ProfileSetupParams } from '../types';
import { useSession } from './use-session';

/**
 * Mutation hook for completing profile setup.
 * Updates query cache for ['profile', userId] and invalidates all dependent views.
 */
export function useProfileSetup() {
  const queryClient = useQueryClient();
  const { completeProfileSetup, user } = useSession();

  return useMutation<Profile, Error, ProfileSetupParams>({
    mutationFn: (params: ProfileSetupParams) => completeProfileSetup(params),
    onSuccess: (profile) => {
      const userId = user?.id || profile.id;
      if (userId) {
        queryClient.setQueryData(['profile', userId], profile);
        queryClient.invalidateQueries({ queryKey: ['profile', userId] });
      }
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['places'] });
      queryClient.invalidateQueries({ queryKey: ['place-reviews'] });
      queryClient.invalidateQueries({ queryKey: ['reviews'] });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      queryClient.invalidateQueries({ queryKey: ['admin-owners'] });
      queryClient.invalidateQueries({ queryKey: ['admin-claims'] });
      queryClient.invalidateQueries({ queryKey: ['admin-actions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-suggestions'] });
      queryClient.invalidateQueries({ queryKey: ['my-places'] });
      queryClient.invalidateQueries({ queryKey: ['my-claims'] });
      queryClient.invalidateQueries({ queryKey: ['owner-places'] });
      queryClient.invalidateQueries({ queryKey: ['my-owned-places'] });
    },
  });
}

