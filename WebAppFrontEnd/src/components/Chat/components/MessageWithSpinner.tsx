import Spinner from "@/components/spinning_progress_bar";

export { MessageWithSpinner };

function MessageWithSpinner({ text }: { text: string }) {
  return (
    <div className="flex flex-row items-center space-x-2">
      <Spinner size={20} />
      <span className="text-sm text-gray-500 dark:text-gray-400">{text}</span>
    </div>
  );
}
