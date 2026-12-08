import './index.css';

import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Home } from './screens/Home.tsx';
import { Puzzle, type ResultSnapshot } from './screens/Puzzle.tsx';
import { Result } from './screens/Result.tsx';
import { Submit } from './screens/Submit.tsx';
import { TrainingVault } from './screens/TrainingVault.tsx';
import { Leaderboard } from './screens/Leaderboard.tsx';

type Screen =
  | { name: 'home' }
  | { name: 'puzzle' }
  | { name: 'result'; snapshot: ResultSnapshot }
  | { name: 'submit' }
  | { name: 'training' }
  | { name: 'leaderboard' };

export const App = () => {
  const [screen, setScreen] = useState<Screen>({ name: 'home' });

  switch (screen.name) {
    case 'home':
      return (
        <Home
          onPlay={() => setScreen({ name: 'puzzle' })}
          onSeeResult={() => setScreen({ name: 'puzzle' })}
          onFillVault={() => setScreen({ name: 'submit' })}
          onTraining={() => setScreen({ name: 'training' })}
          onLeaderboard={() => setScreen({ name: 'leaderboard' })}
        />
      );
    case 'puzzle':
      return <Puzzle onSeeResults={(snapshot) => setScreen({ name: 'result', snapshot })} />;
    case 'result':
      return (
        <Result
          challengeId={screen.snapshot.challengeId}
          score={screen.snapshot.score}
          guesses={screen.snapshot.guesses}
          solved={screen.snapshot.solved}
          secondsRemaining={screen.snapshot.secondsRemaining}
          duration={screen.snapshot.duration}
          onBack={() => setScreen({ name: 'home' })}
        />
      );
    case 'submit':
      return <Submit onDone={() => setScreen({ name: 'home' })} />;
    case 'training':
      return <TrainingVault onDone={() => setScreen({ name: 'home' })} />;
    case 'leaderboard':
      return <Leaderboard onDone={() => setScreen({ name: 'home' })} />;
  }
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
