type ErrorMessageProps = {
  text: string;
  error: Error;
};

// The error's own words, such as the Region's refusal, are shown as they came.
export const ErrorMessage = ({ text, error }: ErrorMessageProps) => (
  <>
    {text}
    <span className="d-block small">{error.message}</span>
  </>
);
