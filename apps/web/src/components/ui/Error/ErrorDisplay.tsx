interface ErrorDisplayProps {
  title?: string;
  error: Error | unknown;
}

const ErrorDisplay: React.FC<ErrorDisplayProps> = ({ title = 'Erro', error }) => {
  return (
    <div className="w-full h-full flex items-center justify-center">
      <div className="text-red-600 text-center">
        <h2 className="text-xl font-bold mb-2">{title}</h2>
        <p>{error instanceof Error ? error.message : 'Ocorreu um erro inesperado'}</p>
      </div>
    </div>
  );
};

export default ErrorDisplay;
