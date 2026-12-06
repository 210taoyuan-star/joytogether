import type { RoomView } from '../net.ts';

export interface GameProps {
  view: any;
  room: RoomView;
  isHost: boolean;
  act: (action: Record<string, unknown>) => void;
  nameOf: (id: string | null | undefined) => string;
}
