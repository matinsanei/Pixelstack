export interface PsContainer {
  ID: string;
  Image: string;
  Command?: string;
  RunningFor?: string;
  Ports?: string;
  Status?: string;
  Names: string;
  Networks?: string;
}

export async function fetchContainers(): Promise<PsContainer[]> {
  const res = await fetch('/api/docker/status');
  if (!res.ok) throw new Error('Failed to fetch containers');
  const containers = await res.json();
  console.log('Fetched containers:', containers);
  return containers;
}

export function getLogsStreamUrl(containerName: string): string {
  return `${window.location.origin}/api/docker/logs/${encodeURIComponent(containerName)}/stream`;
}
