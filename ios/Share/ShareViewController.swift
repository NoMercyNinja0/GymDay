import ImageIO
import UIKit
import UniformTypeIdentifiers

/// "Share → GymDay" from Photos (or any app): the pictures (up to 4) are made smaller and left in the App Group's Inbox. The next
/// time GymDay opens, they open as a meal photo, as Share does on Android.
final class ShareViewController: UIViewController {
    private let label = UILabel()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.04, green: 0.07, blue: 0.11, alpha: 1)
        let icon = UIImageView(image: UIImage(systemName: "fork.knife.circle.fill"))
        icon.tintColor = UIColor(red: 61 / 255, green: 155 / 255, blue: 1, alpha: 1)
        icon.contentMode = .scaleAspectFit
        label.text = "Adding to GymDay…"
        label.textColor = .white
        label.font = .preferredFont(forTextStyle: .headline)
        label.numberOfLines = 0
        label.textAlignment = .center
        let done = UIButton(type: .system)
        done.setTitle("Done", for: .normal)
        done.titleLabel?.font = .preferredFont(forTextStyle: .headline)
        done.addTarget(self, action: #selector(close), for: .touchUpInside)
        let st = UIStackView(arrangedSubviews: [icon, label, done])
        st.axis = .vertical
        st.spacing = 16
        st.alignment = .center
        st.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(st)
        NSLayoutConstraint.activate([
            st.centerXAnchor.constraint(equalTo: view.centerXAnchor), st.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            st.leadingAnchor.constraint(greaterThanOrEqualTo: view.leadingAnchor, constant: 24),
            icon.widthAnchor.constraint(equalToConstant: 56), icon.heightAnchor.constraint(equalToConstant: 56),
        ])
        Task { await take() }
    }

    private func take() async {
        let items = (extensionContext?.inputItems as? [NSExtensionItem]) ?? []
        let providers = items.flatMap { $0.attachments ?? [] }.filter { $0.hasItemConformingToTypeIdentifier(UTType.image.identifier) }
        try? FileManager.default.createDirectory(at: AppGroup.inbox, withIntermediateDirectories: true)
        var n = 0
        let stamp = Int(Date().timeIntervalSince1970 * 1000)
        for p in providers.prefix(4) {
            guard let data = await load(p), let img = UIImage(data: data), let jpg = Self.smaller(img, 1600).jpegData(compressionQuality: 0.85) else { continue }
            // 1.77: when it was taken goes along in the file's name ("…-t<ms>.jpg"): made smaller, the picture itself no longer says
            let u = AppGroup.inbox.appendingPathComponent("\(stamp)-\(n)-t\(Self.takenMs(data)).jpg")
            if (try? jpg.write(to: u, options: .atomic)) != nil { n += 1 }
        }
        await MainActor.run {
            label.text = n == 0 ? "That picture couldn't be opened." :
                (n == 1 ? "Added. Open GymDay to log this meal." : "Added \(n) photos. Open GymDay to log this meal.")
        }
    }

    private func load(_ p: NSItemProvider) async -> Data? {
        await withCheckedContinuation { (c: CheckedContinuation<Data?, Never>) in
            p.loadDataRepresentation(forTypeIdentifier: UTType.image.identifier) { data, _ in
                c.resume(returning: data)
            }
        }
    }

    /// 1.77: when a photo was taken, from what the camera wrote into it ("2026:12:27 13:15:02", and "+05:30" on newer phones), as
    /// milliseconds since 1970; 0 when it says nothing usable. The same rule as Android's SharedPhoto.takenMs.
    static func takenMs(_ data: Data) -> Int64 {
        guard let src = CGImageSourceCreateWithData(data as CFData, nil),
              let props = CGImageSourceCopyPropertiesAtIndex(src, 0, nil) as? [CFString: Any],
              let exif = props[kCGImagePropertyExifDictionary] as? [CFString: Any],
              let when = (exif[kCGImagePropertyExifDateTimeOriginal] as? String) ?? (exif[kCGImagePropertyExifDateTimeDigitized] as? String) else { return 0 }
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX")
        f.calendar = Calendar(identifier: .gregorian)
        f.timeZone = TimeZone.current
        func read(_ text: String, _ format: String) -> Date? {
            f.dateFormat = format
            return f.date(from: text)
        }
        var d: Date?
        if let zone = exif[kCGImagePropertyExifOffsetTimeOriginal] as? String { d = read(when + zone, "yyyy:MM:dd HH:mm:ssxxx") }
        guard let t = d ?? read(when, "yyyy:MM:dd HH:mm:ss"), t.timeIntervalSince1970 > 946_684_800 else { return 0 }
        return Int64(t.timeIntervalSince1970 * 1000)
    }

    /// No side longer than `side` points of pixels, as on Android (SharedPhoto.java), so the photo reads fast and stays small.
    static func smaller(_ img: UIImage, _ side: CGFloat) -> UIImage {
        let w = img.size.width * img.scale, h = img.size.height * img.scale
        let k = min(1, side / max(w, h))
        let size = CGSize(width: (w * k).rounded(), height: (h * k).rounded())
        let f = UIGraphicsImageRendererFormat()
        f.scale = 1
        return UIGraphicsImageRenderer(size: size, format: f).image { _ in img.draw(in: CGRect(origin: .zero, size: size)) }
    }

    @objc private func close() {
        extensionContext?.completeRequest(returningItems: nil)
    }
}
