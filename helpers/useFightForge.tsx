import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getReferences } from "../endpoints/ff/references_GET.schema";
import { getReference } from "../endpoints/ff/reference_GET.schema";
import { postReference, type InputType as ReferenceInput } from "../endpoints/ff/reference_POST.schema";
import { postAttempt, type InputType as AttemptInput } from "../endpoints/ff/attempt_POST.schema";
import { getAttempts } from "../endpoints/ff/attempts_GET.schema";

export const ffKeys = {
  references: ["ff", "references"] as const,
  reference: (key: string) => ["ff", "reference", key] as const,
  attempts: ["ff", "attempts"] as const,
};

export function useFightForge() {
  const queryClient = useQueryClient();
  return {
    useReferences: () => useQuery({ queryKey: ffKeys.references, queryFn: () => getReferences() }),
    useReference: (key: string) => useQuery({ queryKey: ffKeys.reference(key), queryFn: () => getReference({ techniqueKey: key }) }),
    useAttempts: () => useQuery({ queryKey: ffKeys.attempts, queryFn: () => getAttempts(), placeholderData: (previous) => previous }),
    useSaveReference: () =>
      useMutation({
        mutationFn: (input: ReferenceInput) => postReference(input),
        onSuccess: (_data, input) => {
          queryClient.invalidateQueries({ queryKey: ffKeys.references });
          queryClient.invalidateQueries({ queryKey: ffKeys.reference(input.techniqueKey) });
        },
      }),
    useSaveAttempt: () =>
      useMutation({
        mutationFn: (input: AttemptInput) => postAttempt(input),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ffKeys.attempts }),
      }),
  };
}