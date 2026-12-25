import type { UIMessage } from 'ai';
import type {
  AgentDataParts,
  AgentMetadata,
} from '../../../../../packages/shared/src/agent';

export type Message = UIMessage<AgentMetadata, AgentDataParts>;
