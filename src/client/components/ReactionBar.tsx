export type ReactionBarProps = {
  reactions: readonly string[];
  counts: Record<string, number>;
  totalVotes: number;
  yourReaction: string | null;
  voting: boolean;
  onVote: (reaction: string) => void;
};

export const ReactionBar = ({
  reactions,
  counts,
  totalVotes,
  yourReaction,
  voting,
  onVote,
}: ReactionBarProps) => {
  if (yourReaction) {
    return (
      <div className="flex w-full flex-col gap-2">
        {reactions.map((reaction) => {
          const percent = totalVotes > 0 ? Math.round(((counts[reaction] ?? 0) / totalVotes) * 100) : 0;
          const isYours = reaction === yourReaction;
          return (
            <div key={reaction} className="flex flex-col gap-1">
              <div className="flex items-center justify-between font-body text-xs text-text/80">
                <span className={isYours ? 'font-semibold text-accent' : ''}>{reaction}</span>
                <span className="tabular-nums">{percent}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-control bg-surface">
                <div
                  className={isYours ? 'h-full bg-accent' : 'h-full bg-text/40'}
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex w-full gap-2">
      {reactions.map((reaction) => (
        <button
          key={reaction}
          type="button"
          disabled={voting}
          onClick={() => onVote(reaction)}
          className="min-h-11 flex-1 rounded-control bg-surface font-display text-xs uppercase text-text transition-opacity disabled:opacity-50"
        >
          {reaction}
        </button>
      ))}
    </div>
  );
};
