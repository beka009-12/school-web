import axios, { type AxiosRequestConfig } from "axios"

export const customInstance = async <T>(
  config: AxiosRequestConfig
): Promise<T> => {
  const { data } = await axios({ ...config })
  return data
}
