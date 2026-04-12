export function AuroraBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-purple-50 via-teal-50 to-orange-50" />
      <div className="absolute -left-24 -top-24 h-[28rem] w-[28rem] rounded-full bg-tertiary-container/30 blur-[110px] animate-blob" />
      <div
        className="absolute bottom-[-8rem] right-[-4rem] h-[26rem] w-[26rem] rounded-full bg-primary-container/30 blur-[100px] animate-blob"
        style={{animationDelay: '2s'}}
      />
      <div
        className="absolute left-[18%] top-[32%] h-[22rem] w-[22rem] rounded-full bg-secondary-container/20 blur-[100px] animate-blob"
        style={{animationDelay: '4s'}}
      />
    </div>
  );
}
