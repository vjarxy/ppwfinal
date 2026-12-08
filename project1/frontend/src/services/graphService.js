import api from './api'

export const getCrawlGraph = async (jobId) => {
  const response = await api.get(`/crawl/${jobId}/graph`)
  return response.data
}