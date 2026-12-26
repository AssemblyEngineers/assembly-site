package paths.studio;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Consumer;
import org.assemblyengine.studio.api.*;

/** Solves the selected path, and surveys paths that already stand in the world. */
final class Solving {
  private final StudioContext context;
  private final Garden garden;
  private final Consumer<String> status;
  private Jobs.OwnedJob job;

  Solving(StudioContext context, Garden garden, Consumer<String> status) {
    this.context = context;
    this.garden = garden;
    this.status = status;
  }

  void register(List<Registration> registrations) {
    registrations.add(() -> {
      if (job != null) job.close();
    });
    registrations.add(
        context.action(
            new Contributions.Action(
                "solve",
                "Solve path",
                "Work out which blocks of the selected path to pave.",
                Optional.of("solve"),
                Optional.empty(),
                this::whyNot,
                this::solve)));
    registrations.add(
        context.action(
            new Contributions.Action(
                "find-path",
                "Find a path in the world",
                "Draw a box around a path that is already there, and add it to the design.",
                Optional.of("area"),
                Optional.empty(),
                Optional::empty,
                this::survey)));
  }

  private Optional<String> whyNot() {
    if (garden.selected().isEmpty()) return Optional.of("Select one path first.");
    return Optional.empty();
  }

  private void solve() {
    var path = garden.selected().orElseThrow();
    follow(context.jobs().start(Jobs.Request.forElement("pave", path.name())));
  }

  private void survey() {
    follow(
        context
            .jobs()
            .startSurvey(
                new Jobs.SurveyRequest(
                    "find_path", Jobs.SurveyArea.DRAWN_BOX, Map.of("name", "found"), "found.ae")));
  }

  private void follow(Jobs.OwnedJob started) {
    if (job != null) job.close();
    job = started;
    job.follow(update -> {
      status.accept(update.message());
      if (update.state().equals("done")) {
        started.proposedData().ifPresent(data -> preview(started, data));
      }
    });
  }

  /** Outlines what the survey read while the builder decides. */
  private void preview(Jobs.OwnedJob started, Jobs.ProposedData data) {
    var box = started.surveyedBox();
    if (box.isEmpty()) return;
    var none = new Viewport.Overlay(List.of());
    var surveyed =
        new Viewport.Overlay(
            List.of(
                new Viewport.Outline(
                    Crossings.low(box.get()),
                    Crossings.high(box.get()),
                    "cad-selection",
                    "stroke-selection",
                    Viewport.LineStyle.DASHED)));
    data.preparePreview(
        () -> new Jobs.Preview(none, surveyed, "Adds " + String.join(", ", data.files()) + ".", side -> {}));
  }
}
