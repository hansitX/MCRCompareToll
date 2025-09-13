import { useQuery } from "@tanstack/react-query";
import type { McrFile } from "@shared/schema";

export function useMcrFiles(projectId?: string) {
  return useQuery<McrFile[]>({
    queryKey: projectId ? ["/api/mcr-files", { projectId }] : ["/api/mcr-files"],
  });
}

export function useMcrFile(id: string) {
  return useQuery<McrFile>({
    queryKey: ["/api/mcr-files", id],
    enabled: !!id,
  });
}
