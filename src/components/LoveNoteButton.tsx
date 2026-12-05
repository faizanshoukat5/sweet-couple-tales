import { Heart, Plus } from 'lucide-react';
import './LoveNoteButton.css';

/**
 * The animated "Add Your Own Note" button of the Love Note card: flowing gradient, pulsing glow ring and a shimmer
 * sweep at rest; on hover the "+" spins and hearts float up; pressing squishes it. Motion is disabled for people who
 * prefer reduced motion (see LoveNoteButton.css).
 */
interface LoveNoteButtonProps {
  onClick: () => void;
  disabled?: boolean;
  /** smaller button for the slim banner */
  compact?: boolean;
  children?: React.ReactNode;
}

const LoveNoteButton = ({ onClick, disabled = false, compact = false, children = 'Add Your Own Note' }: LoveNoteButtonProps) => (
  <button type="button" className={`love-note-btn${compact ? ' is-compact' : ''}`} onClick={onClick} disabled={disabled}>
    <span className="lnb-shine" aria-hidden />
    <span className="lnb-icon" aria-hidden><Plus strokeWidth={3} /></span>
    <span>{children}</span>
    <span className="lnb-hearts" aria-hidden>
      <Heart />
      <Heart />
      <Heart />
    </span>
  </button>
);

export default LoveNoteButton;
