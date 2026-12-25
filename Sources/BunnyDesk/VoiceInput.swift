import Speech
import SwiftUI

@MainActor final class VoiceInput: ObservableObject {
  @Published var recording = false
  @Published var error = ""
  private let engine = AVAudioEngine()
  private var recognition: SFSpeechRecognitionTask?
  private var request: SFSpeechAudioBufferRecognitionRequest?
  private var generation = 0
  func start(_ buffer: EntryBuffer) {
    guard !buffer.composing else { return }
    generation += 1
    let id = generation
    Task { [self] in
      let permission = await withCheckedContinuation { continuation in
        SFSpeechRecognizer.requestAuthorization { continuation.resume(returning: $0) }
      }
      guard id == generation else { return }
      let authorized =
        permission == .authorized ? await AVCaptureDevice.requestAccess(for: .audio) : false
      guard id == generation else { return }
      guard authorized else {
        error = "请在系统设置的「隐私与安全性」中允许麦克风和语音识别。"
        return
      }
      guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "zh-CN")),
        recognizer.supportsOnDeviceRecognition, recognizer.isAvailable
      else {
        error = "本机中文听写暂不可用，请在系统设置中检查听写语言。"
        return
      }
      let input = engine.inputNode
      let format = input.outputFormat(forBus: 0)
      guard format.sampleRate > 0 && format.channelCount > 0 else {
        error = "未找到可用麦克风。"
        return
      }
      let req = SFSpeechAudioBufferRecognitionRequest()
      req.requiresOnDeviceRecognition = true
      req.shouldReportPartialResults = true
      req.addsPunctuation = true
      request = req
      let prefix = buffer.text
      var previous = prefix
      input.installTap(onBus: 0, bufferSize: 1024, format: format) { audio, _ in req.append(audio) }
      do { try engine.start() } catch {
        finish()
        self.error = error.localizedDescription
        return
      }
      recording = true
      recognition = recognizer.recognitionTask(with: req) { [weak self] result, err in
        Task { @MainActor in
          guard let self, id == self.generation else { return }
          guard buffer.text == previous && !buffer.composing else {
            self.finish()
            return
          }
          if let result {
            previous = prefix + result.bestTranscription.formattedString
            buffer.fill(previous)
          }
          if let err { self.error = err.localizedDescription }
          if err != nil || result?.isFinal == true { self.finish() }
        }
      }
    }
  }
  func finish() {
    generation += 1
    guard let req = request else { return }
    engine.stop()
    engine.inputNode.removeTap(onBus: 0)
    req.endAudio()
    recognition?.cancel()
    recognition = nil
    request = nil
    recording = false
  }
}
