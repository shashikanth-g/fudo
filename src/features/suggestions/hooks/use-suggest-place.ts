import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/auth';
import { SuggestPlaceParams } from '@/types/database';
import { suggestPlace } from '../api';

export function useSuggestPlace() {
  const { session } = useSession();
  const userId = session?.user?.id ?? 'anonymous';
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: SuggestPlaceParams) => suggestPlace(params),
    onSuccess: () => {
      // Invalidate suggestions query if admin or user has one
      queryClient.invalidateQueries({ queryKey: ['admin-suggestions'] });
      queryClient.invalidateQueries({ queryKey: ['my-suggestions', userId] });
    },
  });
}
