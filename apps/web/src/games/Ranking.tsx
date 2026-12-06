// 排名表：本場排名和房間排行榜共用。AI 玩家另外標示，前三名有獎牌色。
import { useT } from '../i18n.ts';
import { Avatar } from '../Avatar.tsx';

export interface RankRow {
  id: string;
  name: string;
  isBot: boolean;
  score: number;
  rank: number;
  wins?: number;
  games?: number;
}

export function Ranking({ rows, you, mine, title, board }: { rows: RankRow[]; you: string; mine?: { score: number; rank: number; of: number } | null; title?: string; board?: boolean }) {
  const { t } = useT();
  if (!rows.length) return null;
  return (
    <div className="ranking">
      <h3>{title ?? t('rkTitle')}</h3>
      {mine && <p className="rkmine">{t('rkMine', mine.rank, mine.of, mine.score)}</p>}
      <ol>
        {rows.map((r) => (
          <li key={r.id} className={`${r.id === you ? 'me' : ''} m${r.rank <= 3 ? r.rank : 0}`}>
            <span className="rkno" aria-label={t('rkRank', r.rank)}>{r.rank}</span>
            <Avatar name={r.name} bot={r.isBot} />
            <span className="rkname">
              {r.name}
              {r.isBot && !r.name.startsWith('AI') && <span className="tag ai">AI</span>}
            </span>
            {board && <span className="rkmeta">{t('rkWins', r.wins ?? 0, r.games ?? 0)}</span>}
            <b className="rkscore">{t('rkPoints', r.score)}</b>
          </li>
        ))}
      </ol>
    </div>
  );
}
