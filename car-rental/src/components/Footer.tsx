export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div>
          <div className="brand footer-brand">
            <span className="brand-mark">C</span>
            <span>CarRental</span>
          </div>
          <p>Аренда автомобилей для путешествий и бизнеса.</p>
        </div>
        <div className="footer-meta">
          <span>+7 (705) 453-66-57</span>
          <span>info@driverent.kz</span>
        </div>
        <p className="copyright">© {new Date().getFullYear()} CarRental</p>
      </div>
    </footer>
  );
}