import { useQuery } from "@tanstack/react-query"
import axios from "axios"

interface MeResponse {
  user: { firstName: string; lastName: string; role: string }
}

export function useMe() {
  return useQuery<MeResponse>({
    queryKey: ["me"],
    queryFn: async () => {
      const { data } = await axios.get<MeResponse>("/api/me")
      return data
    },
    staleTime: 10 * 60 * 1000,
    retry: false,
  })
}
