import UIKit
import UniformTypeIdentifiers
import LocalAuthentication
import Speech
import AVFoundation
import VisionKit

/// The phone's own pieces the page asks for: sharing, saving and opening files, Face ID, vibration, voice and barcodes.
final class Phone: NSObject, UIDocumentPickerDelegate {
    private weak var bridge: Bridge?
    private var importing = false
    private var savedMessage = "Saved"

    init(bridge: Bridge) { self.bridge = bridge }

    private var top: UIViewController? {
        var v = bridge?.host as UIViewController?
        while let p = v?.presentedViewController { v = p }
        return v
    }

    func openSettings() {
        if let u = URL(string: UIApplication.openNotificationSettingsURLString) { UIApplication.shared.open(u) }
    }

    // MARK: sharing

    private func present(_ items: [Any]) {
        guard let t = top else { return }
        let vc = UIActivityViewController(activityItems: items, applicationActivities: nil)
        vc.popoverPresentationController?.sourceView = t.view
        vc.popoverPresentationController?.sourceRect = CGRect(x: t.view.bounds.midX, y: t.view.bounds.maxY - 40, width: 1, height: 1)
        t.present(vc, animated: true)
    }

    func shareText(_ text: String) { present([text]) }

    private func tempFile(_ name: String, _ data: Data) -> URL? {
        let safe = String(name.unicodeScalars.filter { ($0.isASCII && CharacterSet.alphanumerics.contains($0)) || ".-_".unicodeScalars.contains($0) })
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent("out", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let u = dir.appendingPathComponent(safe.isEmpty ? "GymDay-file" : safe)
        do { try data.write(to: u, options: .atomic); return u } catch { return nil }
    }

    /// A text file (the history spreadsheet) shared through the share sheet.
    func shareFile(name: String, mime: String, text: String) {
        guard let u = tempFile(name, Data(text.utf8)) else { bridge?.toast("Could not share the file"); return }
        present([u])
    }

    /// A picture (a workout card, the year wrapped) with words.
    func shareImage(dataUrl: String, text: String) {
        let b64 = dataUrl.firstIndex(of: ",").map { String(dataUrl[dataUrl.index(after: $0)...]) } ?? dataUrl
        guard let d = Data(base64Encoded: b64, options: .ignoreUnknownCharacters), let img = UIImage(data: d) else {
            bridge?.toast("Could not share the picture")
            return
        }
        present(text.isEmpty ? [img] : [img, text])
    }

    // MARK: files: Save to Files, and a backup back in

    func saveFile(name: String, mime: String, text: String, done: String) {
        guard let u = tempFile(name, Data(text.utf8)), let t = top else { bridge?.toast("Could not save the file"); return }
        savedMessage = done
        importing = false
        let p = UIDocumentPickerViewController(forExporting: [u], asCopy: true)
        p.delegate = self
        t.present(p, animated: true)
    }

    func importBackup() {
        guard let t = top else { return }
        importing = true
        let p = UIDocumentPickerViewController(forOpeningContentTypes: [.json, .text, .data], asCopy: true)
        p.delegate = self
        p.allowsMultipleSelection = false
        t.present(p, animated: true)
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard importing else { bridge?.toast(savedMessage); return }
        importing = false
        guard let u = urls.first else { return }
        let ok = u.startAccessingSecurityScopedResource()
        defer { if ok { u.stopAccessingSecurityScopedResource() } }
        guard let s = try? String(contentsOf: u, encoding: .utf8) else { bridge?.toast("Could not read that file"); return }
        bridge?.call("onBackupImported", s)
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) { importing = false }

    // MARK: a tap you can feel

    func vibrate(ms: Double) {
        if ms >= 120 {
            UINotificationFeedbackGenerator().notificationOccurred(.success)
        } else {
            let g = UIImpactFeedbackGenerator(style: ms >= 40 ? .medium : .light)
            g.impactOccurred()
        }
    }

    // MARK: Face ID before GymDay opens (the fingerprint lock on Android)

    func unlock() {
        let c = LAContext()
        c.localizedFallbackTitle = "Use passcode"
        guard c.canEvaluatePolicy(.deviceOwnerAuthentication, error: nil) else { bridge?.call("onUnlock", true); return }
        c.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: "Unlock GymDay") { ok, _ in
            DispatchQueue.main.async { self.bridge?.call("onUnlock", ok) }
        }
    }

    // MARK: voice: what was said comes back to window.onVoice([heard…], "ok" | "cancel" | "none")

    func listen(lang: String, prompt: String) {
        SFSpeechRecognizer.requestAuthorization { st in
            DispatchQueue.main.async {
                guard st == .authorized else { self.bridge?.call("onVoice", nil, "none"); return }
                AVAudioApplication.requestRecordPermission { ok in
                    DispatchQueue.main.async {
                        guard ok, let t = self.top else { self.bridge?.call("onVoice", nil, "none"); return }
                        let v = VoiceSheet(lang: lang, prompt: prompt) { heard, how in self.bridge?.call("onVoice", heard, how) }
                        t.present(v, animated: true)
                    }
                }
            }
        }
    }

    // MARK: barcodes on a packet: window.onBarcode(key, code, error)

    func scanBarcode(key: String) {
        guard DataScannerViewController.isSupported else { bridge?.call("onBarcode", key, nil, "This iPhone can't scan barcodes"); return }
        AVCaptureDevice.requestAccess(for: .video) { ok in
            DispatchQueue.main.async {
                guard ok, DataScannerViewController.isAvailable, let t = self.top else {
                    self.bridge?.call("onBarcode", key, nil, ok ? "The camera is busy" : "Allow the camera for GymDay in Settings to scan barcodes")
                    return
                }
                let s = BarcodeSheet { code, err in self.bridge?.call("onBarcode", key, code, err) }
                t.present(s, animated: true)
            }
        }
    }
}

/// Listens until the person taps Done (or stops talking for a while) and hands back what it heard.
final class VoiceSheet: UIViewController {
    private let lang: String, prompt: String
    private let done: ([String]?, String) -> Void
    private let engine = AVAudioEngine()
    private var task: SFSpeechRecognitionTask?
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var heard: [String] = []
    private var finished = false
    private let label = UILabel()
    private var quiet: Timer?

    init(lang: String, prompt: String, done: @escaping ([String]?, String) -> Void) {
        self.lang = lang.range(of: "^[a-z]{2}-[A-Z]{2}$", options: .regularExpression) != nil ? lang : "en-IN"
        self.prompt = prompt
        self.done = done
        super.init(nibName: nil, bundle: nil)
        modalPresentationStyle = .pageSheet
        if let s = sheetPresentationController { s.detents = [.medium()]; s.prefersGrabberVisible = true }
    }

    required init?(coder: NSCoder) { fatalError() }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.08, green: 0.1, blue: 0.16, alpha: 1)
        let title = UILabel()
        title.text = prompt.isEmpty ? "Listening…" : prompt
        title.font = .preferredFont(forTextStyle: .headline)
        title.textColor = .white
        title.numberOfLines = 0
        title.textAlignment = .center
        label.text = "Speak now"
        label.font = .preferredFont(forTextStyle: .title3)
        label.textColor = UIColor(white: 1, alpha: 0.8)
        label.numberOfLines = 0
        label.textAlignment = .center
        let mic = UIImageView(image: UIImage(systemName: "mic.circle.fill"))
        mic.tintColor = Theme.accent
        mic.contentMode = .scaleAspectFit
        let btn = UIButton(type: .system)
        btn.setTitle("Done", for: .normal)
        btn.titleLabel?.font = .preferredFont(forTextStyle: .headline)
        btn.addTarget(self, action: #selector(stop), for: .touchUpInside)
        let st = UIStackView(arrangedSubviews: [title, mic, label, btn])
        st.axis = .vertical
        st.spacing = 18
        st.alignment = .center
        st.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(st)
        NSLayoutConstraint.activate([
            st.centerXAnchor.constraint(equalTo: view.centerXAnchor), st.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 32),
            st.leadingAnchor.constraint(greaterThanOrEqualTo: view.leadingAnchor, constant: 24), mic.heightAnchor.constraint(equalToConstant: 64),
            mic.widthAnchor.constraint(equalToConstant: 64),
        ])
        start()
    }

    /// The audio session and the engine can take a moment to switch on and off, so that is done here, never on the main thread
    /// (Xcode's "AVAudioSession Hang Risk"). One serial queue: stopping always comes after starting.
    private static let audioQ = DispatchQueue(label: "app.gymday.voice")

    private func start() {
        guard let rec = SFSpeechRecognizer(locale: Locale(identifier: lang)) ?? SFSpeechRecognizer(), rec.isAvailable else { finish("none"); return }
        let engine = self.engine
        Self.audioQ.async { [weak self] in
            do {
                let s = AVAudioSession.sharedInstance()
                try s.setCategory(.record, mode: .measurement, options: .duckOthers)
                try s.setActive(true, options: .notifyOthersOnDeactivation)
                let r = SFSpeechAudioBufferRecognitionRequest()
                r.shouldReportPartialResults = true
                let input = engine.inputNode
                input.installTap(onBus: 0, bufferSize: 1024, format: input.outputFormat(forBus: 0)) { b, _ in r.append(b) }
                engine.prepare()
                try engine.start()
                DispatchQueue.main.async { [weak self] in
                    // closed while the microphone was switching on: finish() has already queued the stop
                    guard let self = self, !self.finished else { r.endAudio(); return }
                    self.request = r
                    self.task = rec.recognitionTask(with: r) { [weak self] res, err in
                        guard let self = self else { return }
                        if let res = res {
                            self.heard = [res.bestTranscription.formattedString] + res.transcriptions.dropFirst().prefix(2).map { $0.formattedString }
                            let said = res.bestTranscription.formattedString
                            DispatchQueue.main.async { [weak self] in
                                guard let self = self else { return }
                                self.label.text = said
                                self.quiet?.invalidate()
                                self.quiet = Timer.scheduledTimer(withTimeInterval: 2.0, repeats: false) { [weak self] _ in self?.stop() }
                            }
                            if res.isFinal { DispatchQueue.main.async { [weak self] in self?.finish("ok") } }
                        }
                        if err != nil { DispatchQueue.main.async { [weak self] in guard let self = self else { return }; self.finish(self.heard.isEmpty ? "cancel" : "ok") } }
                    }
                }
            } catch {
                DispatchQueue.main.async { [weak self] in self?.finish("none") }
            }
        }
    }

    @objc private func stop() {
        request?.endAudio()
        finish(heard.isEmpty ? "cancel" : "ok")
    }

    private func finish(_ how: String) {
        guard !finished else { return }
        finished = true
        quiet?.invalidate()
        task?.cancel()
        let engine = self.engine
        Self.audioQ.async {
            if engine.isRunning { engine.stop(); engine.inputNode.removeTap(onBus: 0) }
            try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
        }
        let h = heard, d = done
        dismiss(animated: true) { d(how == "ok" ? h : nil, how) }
    }

    override func viewDidDisappear(_ animated: Bool) {
        super.viewDidDisappear(animated)
        if !finished { finish(heard.isEmpty ? "cancel" : "ok") }
    }
}

/// The camera, reading the first product barcode it sees. 1.60: only the barcodes printed on food packets (EAN-13/8, UPC-A/E; a QR
/// code or a shop's label is not taken), and only a number with the right check digit; the accurate reader; zoomed so an iPhone whose
/// camera can't focus close up (the Pro models) still reads a small barcode; Light, Type the number, and a hint after 8 s.
final class BarcodeSheet: UIViewController, DataScannerViewControllerDelegate {
    private let done: (String?, String?) -> Void
    private var answered = false
    private let scanner = DataScannerViewController(recognizedDataTypes: [.barcode(symbologies: [.ean13, .ean8, .upce])],
                                                    qualityLevel: .accurate, isHighlightingEnabled: true)
    private let hint = UILabel()
    private var light: UIButton?
    private var torchOn = false
    private var hintTimer: Timer?

    init(done: @escaping (String?, String?) -> Void) {
        self.done = done
        super.init(nibName: nil, bundle: nil)
        modalPresentationStyle = .fullScreen
    }

    required init?(coder: NSCoder) { fatalError() }

    private func pill(_ title: String, _ action: Selector) -> UIButton {
        var c = UIButton.Configuration.filled()
        c.title = title
        c.baseBackgroundColor = UIColor(white: 0, alpha: 0.55)
        c.baseForegroundColor = .white
        c.cornerStyle = .capsule
        c.contentInsets = NSDirectionalEdgeInsets(top: 12, leading: 18, bottom: 12, trailing: 18)
        let b = UIButton(configuration: c)
        b.addTarget(self, action: action, for: .touchUpInside)
        return b
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        scanner.delegate = self
        addChild(scanner)
        scanner.view.frame = view.bounds
        scanner.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(scanner.view)
        scanner.didMove(toParent: self)
        let close = UIButton(type: .close)
        close.accessibilityLabel = "Close the scanner"
        close.translatesAutoresizingMaskIntoConstraints = false
        close.addTarget(self, action: #selector(cancel), for: .touchUpInside)
        view.addSubview(close)
        hint.text = "Point at the barcode on the packet"
        hint.textColor = .white
        hint.font = .preferredFont(forTextStyle: .headline)
        hint.numberOfLines = 2
        hint.textAlignment = .center
        hint.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(hint)
        let row = UIStackView()
        row.axis = .horizontal
        row.spacing = 10
        row.translatesAutoresizingMaskIntoConstraints = false
        if let d = AVCaptureDevice.default(for: .video), d.hasTorch {
            let l = pill("Light", #selector(toggleLight))
            light = l
            row.addArrangedSubview(l)
        }
        row.addArrangedSubview(pill("Type the number", #selector(typeIt)))
        view.addSubview(row)
        NSLayoutConstraint.activate([
            close.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 12),
            close.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -16),
            row.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -20),
            row.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            hint.bottomAnchor.constraint(equalTo: row.topAnchor, constant: -16),
            hint.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 24),
            hint.trailingAnchor.constraint(equalTo: view.trailingAnchor, constant: -24),
        ])
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        try? scanner.startScanning()
        // Apple's way to pick a zoom for codes: a 30 mm barcode filling half the picture, at the closest distance the camera focuses
        if let d = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back), d.minimumFocusDistance > 0 {
            let fov = Double(d.activeFormat.videoFieldOfView) * .pi / 180
            let closest = (30.0 / 0.5) / tan(fov / 2)
            let want = Double(d.minimumFocusDistance) / closest
            if want > 1.05 { scanner.zoomFactor = max(scanner.minZoomFactor, min(min(want, 2.5), scanner.maxZoomFactor)) }
        }
        hintTimer = Timer.scheduledTimer(withTimeInterval: 8, repeats: false) { [weak self] _ in
            guard let s = self, !s.answered else { return }
            s.hint.text = s.light != nil && !s.torchOn ? "Hold it a little further away, or turn on Light" : "Hold it a little further away, and steady"
        }
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        hintTimer?.invalidate()
        setTorch(false)
    }

    /// The product number a scan stands for, or nil: EAN-13/8 and UPC-A with the right check digit; a UPC-E written out as its UPC-A
    static func productCode(_ raw: String) -> String? {
        let d = String(raw.unicodeScalars.filter { $0.value >= 48 && $0.value <= 57 }.map(Character.init))
        if checkOk(d) { return d }
        if d.count == 8 || d.count == 7 || d.count == 6 {
            let e = d.count == 6 ? "0" + d : d
            if e.count == 8, let a = upcEtoA(e), checkOk(a) { return e }
            if e.count == 7 { for c in 0...9 { if let a = upcEtoA(e + String(c)), checkOk(a) { return e + String(c) } } }
        }
        return nil
    }

    static func checkOk(_ s: String) -> Bool {
        let n = Array(s)
        guard [8, 12, 13, 14].contains(n.count), n.allSatisfy({ $0.isASCII && $0.isNumber }) else { return false }
        var sum = 0, k = 0
        for i in stride(from: n.count - 2, through: 0, by: -1) { sum += Int(String(n[i]))! * (k % 2 == 0 ? 3 : 1); k += 1 }
        return (10 - sum % 10) % 10 == Int(String(n[n.count - 1]))!
    }

    static func upcEtoA(_ e: String) -> String? {
        let c = Array(e)
        guard c.count == 8, c[0] == "0" || c[0] == "1" else { return nil }
        let m = Array(c[1...6]), last = m[5]
        let mid: String
        switch last {
        case "0", "1", "2": mid = String(m[0...1]) + String(last) + "0000" + String(m[2...4])
        case "3": mid = String(m[0...2]) + "00000" + String(m[3...4])
        case "4": mid = String(m[0...3]) + "00000" + String(m[4])
        default: mid = String(m[0...4]) + "0000" + String(last)
        }
        return String(c[0]) + mid + String(c[7])
    }

    private func take(_ items: [RecognizedItem]) {
        for item in items {
            if case .barcode(let b) = item, let v = b.payloadStringValue, let code = BarcodeSheet.productCode(v) { answer(code, nil); return }
        }
    }

    func dataScanner(_ dataScanner: DataScannerViewController, didAdd addedItems: [RecognizedItem], allItems: [RecognizedItem]) { take(addedItems) }

    func dataScanner(_ dataScanner: DataScannerViewController, didUpdate updatedItems: [RecognizedItem], allItems: [RecognizedItem]) { take(updatedItems) }

    private func setTorch(_ on: Bool) {
        guard let d = AVCaptureDevice.default(for: .video), d.hasTorch, torchOn != on else { return }
        do {
            try d.lockForConfiguration()
            d.torchMode = on ? .on : .off
            d.unlockForConfiguration()
            torchOn = on
            light?.configuration?.title = on ? "Light off" : "Light"
        } catch { }
    }

    @objc private func toggleLight() { setTorch(!torchOn) }

    @objc private func typeIt() { answer(nil, "type") }

    @objc private func cancel() { answer(nil, "cancelled") }

    private func answer(_ code: String?, _ err: String?) {
        guard !answered else { return }
        answered = true
        hintTimer?.invalidate()
        setTorch(false)
        scanner.stopScanning()
        if code != nil { UIImpactFeedbackGenerator(style: .medium).impactOccurred() }
        let d = done
        dismiss(animated: true) { d(code, err) }
    }
}
