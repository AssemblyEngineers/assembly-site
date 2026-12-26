package paths.studio;

import java.util.ArrayList;
import java.util.List;
import org.assemblyengine.studio.api.*;
import org.assemblyengine.studio.api.Viewport.*;

/** Draws the selected path and the places where others cross it. */
final class Crossings {
  private final StudioContext context;
  private final Garden garden;
  private Overlay overlay = new Overlay(List.of());

  Crossings(StudioContext context, Garden garden) {
    this.context = context;
    this.garden = garden;
  }

  void register(List<Registration> registrations) {
    garden.listen(() -> overlay = draw());
    registrations.add(context.overlay("crossings", () -> overlay));
  }

  private Overlay draw() {
    var selected = garden.selected();
    if (selected.isEmpty()) return new Overlay(List.of());
    var path = selected.get();
    var low = low(path.box());
    var high = high(path.box());
    double middle = (low.z() + high.z()) / 2;

    var shapes = new ArrayList<Primitive>();
    shapes.add(new Outline(low, high, "cad-selection", "stroke-selection", LineStyle.SOLID));
    shapes.add(
        new Line(
            new Workspace.Point(low.x(), low.y() + 0.5, middle),
            new Workspace.Point(high.x(), low.y() + 0.5, middle),
            "cad-dimension",
            "stroke-hairline",
            LineStyle.DASHED));
    shapes.add(
        new Label(
            new Workspace.Point(low.x() + 2.5, low.y() + 0.5, middle),
            Math.round(high.x() - low.x()) + " blocks",
            "cad-dimension",
            "ui-caption"));

    for (var other : garden.paths()) {
      if (other.equals(path) || !crosses(path.box(), other.box())) continue;
      var from = low(shared(path.box(), other.box()));
      var to = high(shared(path.box(), other.box()));
      shapes.add(
          new Pickable(
              List.of(
                  new ShadedColumn(from, to, "earth-fill"),
                  new Outline(from, to, "earth-fill", "stroke-selection", LineStyle.SOLID)),
              "Show the crossing with " + other.name(),
              () -> lookAt(from, to)));
    }
    return new Overlay(
        shapes,
        List.of(
            new LegendEntry("Path", "cad-selection"),
            new LegendEntry("Length", "cad-dimension"),
            new LegendEntry("Crossing", "earth-fill")),
        "Crossings of " + path.name());
  }

  private void lookAt(Workspace.Point from, Workspace.Point to) {
    var middle =
        new Workspace.Point((from.x() + to.x()) / 2, from.y(), (from.z() + to.z()) / 2);
    var eye = new Workspace.Point(middle.x() + 6, middle.y() + 8, middle.z() + 6);
    context.camera().requestMove(new Workspace.CameraPlace(eye, middle));
  }

  static boolean crosses(Jobs.Box a, Jobs.Box b) {
    return a.min().x() <= b.max().x() && b.min().x() <= a.max().x()
        && a.min().y() <= b.max().y() && b.min().y() <= a.max().y()
        && a.min().z() <= b.max().z() && b.min().z() <= a.max().z();
  }

  private static Jobs.Box shared(Jobs.Box a, Jobs.Box b) {
    return new Jobs.Box(
        new Jobs.Cell(
            Math.max(a.min().x(), b.min().x()),
            Math.max(a.min().y(), b.min().y()),
            Math.max(a.min().z(), b.min().z())),
        new Jobs.Cell(
            Math.min(a.max().x(), b.max().x()),
            Math.min(a.max().y(), b.max().y()),
            Math.min(a.max().z(), b.max().z())));
  }

  static Workspace.Point low(Jobs.Box box) {
    return new Workspace.Point(box.min().x(), box.min().y(), box.min().z());
  }

  /** A box names whole blocks, so its far corner is one block further on in the world. */
  static Workspace.Point high(Jobs.Box box) {
    return new Workspace.Point(box.max().x() + 1, box.max().y() + 1, box.max().z() + 1);
  }
}
