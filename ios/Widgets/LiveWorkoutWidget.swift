import WidgetKit
import SwiftUI
import ActivityKit
import AppIntents

/// The running workout on the Lock Screen and in the Dynamic Island, with its two buttons (Tick set and Pause; Resume and
/// Finish when paused). 1.66: the new look ("Glow"): the exercise and its set in front, the sets as a bar in pieces, one for each
/// exercise. The Lock Screen card is light or dark as GymDay is set; the Dynamic Island is always black, so it uses the dark colours.
struct WorkoutLiveActivity: Widget {
    private let g = Glow(dark: true)

    var body: some WidgetConfiguration {
        ActivityConfiguration(for: WorkoutAttributes.self) { context in
            LockCard(s: context.state)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Text(context.state.ex.isEmpty ? context.state.title : context.state.ex).font(Glow.num(17)).foregroundStyle(g.ink).lineLimit(1).minimumScaleFactor(0.7)
                        .padding(.leading, 6)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    TimerText(s: context.state, g: g).font(Glow.num(17).monospacedDigit())
                        .frame(minWidth: 56, alignment: .trailing).padding(.trailing, 6)          // the island's corner cut the last digit
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(alignment: .leading, spacing: 9) {
                        IslandLine(s: context.state, g: g)
                        if !context.state.ended && context.state.total > 0 { GlowSegs(g: g, list: context.state.pieces, done: context.state.done, height: 5) }
                        WorkoutButtons(s: context.state, g: g, height: 36)
                    }
                    .padding(.horizontal, 6)
                    .padding(.top, 2)
                }
            } compactLeading: {
                // the sets as a small ring round a dumbbell
                ZStack {
                    Circle().stroke(g.track, lineWidth: 2.5)
                    Circle().trim(from: 0, to: max(0.001, context.state.progress))
                        .stroke(g.tone(.go), style: StrokeStyle(lineWidth: 2.5, lineCap: .round))
                        .rotationEffect(.degrees(-90))
                    Image(systemName: "dumbbell.fill").font(.system(size: 8.5, weight: .bold)).foregroundStyle(g.accent)
                }
                .frame(width: 21, height: 21)
                .accessibilityLabel(Text("\(context.state.done) of \(context.state.total) sets done"))
            } compactTrailing: {
                TimerText(s: context.state, g: g).font(.caption2.monospacedDigit().weight(.semibold)).frame(maxWidth: 52)
            } minimal: {
                Image(systemName: "dumbbell.fill").foregroundStyle(g.accent)
            }
            .widgetURL(Go.to(context.state.ended ? "saved" : "workout"))          // 1.80
            .keylineTint(g.accent)
        }
    }
}

/// The set and what is in it ("Set 3 of 4 · 60 kg × 8"), or that the workout is paused.
private struct IslandLine: View {
    let s: WorkoutAttributes.ContentState
    let g: Glow

    var body: some View {
        let set = s.set.isEmpty ? s.text : s.set, head = s.paused && !s.ended ? "Paused" + (set.isEmpty ? "" : " · " + set) : set
        (Text(head).foregroundStyle(g.sub) + Text(s.aim.isEmpty || s.ended ? "" : (head.isEmpty ? "" : " · ") + s.aim).fontWeight(.semibold).foregroundStyle(g.ink))
            .font(.system(size: 13)).lineLimit(1).minimumScaleFactor(0.8)
    }
}

/// The card on the Lock Screen: the same as the widget during a workout; after Finish, what was saved.
struct LockCard: View {
    let s: WorkoutAttributes.ContentState
    @Environment(\.colorScheme) var phone

    var body: some View {
        let g = WTheme.glow(phone)
        Group {
            if s.ended {
                HStack(spacing: 14) {
                    GlowRing(g: g, size: 46, v: 1, colors: g.colors(.ok), num: "#check")
                    VStack(alignment: .leading, spacing: 3) {
                        Text(s.title).font(Glow.num(18)).foregroundStyle(g.ink).lineLimit(1).minimumScaleFactor(0.75)
                        if !s.text.isEmpty { Text(s.text).font(.system(size: 13.5)).foregroundStyle(g.sub).lineLimit(2) }
                    }
                    Spacer(minLength: 6)
                    TimerText(s: s, g: g).font(Glow.num(18).monospacedDigit()).lineLimit(1)
                }
            } else {
                Training(s: s, g: g).frame(minHeight: 118)
            }
        }
        .padding(16)
        .widgetURL(Go.to(s.ended ? "saved" : "workout"))          // 1.80: a tap leads to the workout, not to whatever page was open last
        .background { g.glass(s.ended ? "rec" : "live") }
        .environment(\.colorScheme, WTheme.scheme(phone))
        .activityBackgroundTint(g.dark ? hue(0x0D182B) : hue(0xF2F6FF))
        .activitySystemActionForegroundColor(g.ink)
    }
}
