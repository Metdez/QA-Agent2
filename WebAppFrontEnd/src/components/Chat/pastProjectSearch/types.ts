export type { ChatMessage, Project, ProjectResponse, RetrievedContext };

interface RetrievedContext {
  database?: string;
  source?: string;
  section?: string;
  pages?: number[];
  clause: string;
  distance?: number;
}

interface ChatMessage {
  query: string;
  responses: Record<string, ProjectResponse>;
  comparison: {
    response: string;
    projects: string[];
    context?: RetrievedContext[];
    isLoading?: boolean; // Added this line
  } | null;
}

interface ProjectResponse {
  response: string;
  context: RetrievedContext[];
  isLoading: boolean;
}

type Project =
  | "A86"
  | "Cairo"
  | "City Rail Link"
  | "Copenhaguen"
  | "Flamanville"
  | "HRBT"
  | "ITER"
  | "Lee Tunnel"
  | "Lusail"
  | "Metro Rennes"
  | "ORB"
  | "Panama"
  | "Thames Tideway";
