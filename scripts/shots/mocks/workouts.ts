// Training-Hooks ohne Supabase: Änderungen an Sätzen gehen an window.__patch (falls gesetzt).
const q = { data: [], isLoading: false }
const m = { mutate: () => {}, mutateAsync: async () => {} }
export const newId = () => Math.random().toString(36).slice(2)
export const useWorkouts = () => q
export const useWorkoutSets = () => q
export const useAllSets = () => q
export const useCreateWorkout = () => m
export const useAddSet = () => m
export const useAddSets = () => m
export const useUpdateSet = () => ({
  mutate: (p: unknown) => (window as { __patch?: (p: unknown) => void }).__patch?.(p),
})
export const useDeleteSet = () => m
export const useDeleteWorkout = () => m
