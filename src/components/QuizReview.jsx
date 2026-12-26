import styles from './Quiz.module.css';

export default function QuizReview({ results, showArea = false }) {
  return (
    <ol className={styles.reviewList}>
      {results.map((item, index) => (
        <li
          key={item.questionId}
          className={`${styles.reviewItem} ${item.correct ? styles.reviewCorrect : styles.reviewWrong}`}
        >
          <div className={styles.reviewHead}>
            <span className={`badge ${item.correct ? 'badge-success' : 'badge-danger'}`}>
              {item.correct ? 'Correct' : 'Not quite'}
            </span>
            {showArea && item.areaName ? <span className="badge">{item.areaName}</span> : null}
          </div>
          <p className={styles.reviewQuestion}>
            {index + 1}. {item.question}
          </p>
          <ul className={styles.reviewChoices}>
            {item.choices.map((choice, choiceIndex) => {
              const isCorrect = choiceIndex === item.correctAnswer;
              const isSelected = choiceIndex === item.selected;
              let className = styles.choicePill;
              if (isCorrect) className = `${styles.choicePill} ${styles.choiceCorrect}`;
              else if (isSelected) className = `${styles.choicePill} ${styles.choiceWrong}`;
              const tag = isCorrect ? 'Correct answer' : isSelected ? 'Your answer' : '';
              return (
                <li key={choiceIndex} className={className}>
                  <span>{choice}</span>
                  {tag ? <span className={styles.choiceTag}>{tag}</span> : null}
                </li>
              );
            })}
            {item.selected < 0 ? (
              <li className={styles.choiceMissed}>You did not answer this question.</li>
            ) : null}
          </ul>
          <p className={styles.explanation}>
            <strong>Why: </strong>
            {item.explanation}
          </p>
        </li>
      ))}
    </ol>
  );
}
