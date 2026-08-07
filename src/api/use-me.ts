import { useGetProfile } from "@/src/api/generated/endpoints/profile/profile"

export function useMe() {
  return useGetProfile({
    query: {
      staleTime: 10 * 60 * 1000,
      retry: false,
    },
  })
}
