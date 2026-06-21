const Spinner = ({ size = 40, className = "" }) => {
  return (
    <div className={`flex justify-center items-center ${className}`}>
      <div
        className="rounded-full"
        style={{
          width: size,
          height: size,
          borderWidth: "4px",
          borderStyle: "solid",
          borderColor: "#e2e8f0",
          borderTopColor: "#475569",
          animation: "spin 1s linear infinite",
        }}
        role="status"
        aria-label="loading"
      >
        <span className="sr-only">Loading...</span>
      </div>
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default Spinner;
