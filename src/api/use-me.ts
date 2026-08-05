import { useQuery } from "@tanstack/react-query"
import axios from "axios"
import type { ProfileResponse } from "@/src/features/profile/profile-types"

export function useMe() {
  return useQuery<ProfileResponse>({
    queryKey: ["profile"],
    queryFn: async () => {
      const { data } = await axios.get<ProfileResponse>("/api/profile")
      return data
    },
    staleTime: 10 * 60 * 1000,
    retry: false,
  })
}
