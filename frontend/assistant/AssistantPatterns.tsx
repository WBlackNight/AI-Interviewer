import React from 'react';

export function AssistantActivity({ stage }: { stage: string }) {
  return (
    <p className="assistant-activity" role="status">
      {stage && <span key={stage}>{stage}</span>}
    </p>
  );
}

export function AnswerSkeleton() {
  return (
    <div className="assistant-skeleton" aria-hidden="true">
      <span className="loading-skeleton" />
      <span className="loading-skeleton" />
    </div>
  );
}

export type Recommendation = {
  title: string;
  description: string;
  prompt: string;
  position?: string;
};

export function Recommendations({
  items,
  disabled,
  onSelect,
}: {
  items: Recommendation[];
  disabled: boolean;
  onSelect: (item: Recommendation) => void;
}) {
  return (
    <ul className="assistant-recommendations" aria-label="推荐问题">
      {items.map((item) => (
        <li key={item.title}>
          <button type="button" disabled={disabled} onClick={() => onSelect(item)}>
            <strong>{item.title}</strong>
            <small>{item.description}</small>
          </button>
        </li>
      ))}
    </ul>
  );
}
