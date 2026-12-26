package paths.studio;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.OptionalDouble;
import org.assemblyengine.studio.api.*;

/** A section from west to east along the selected path, with what passes over it. */
final class Section implements ProfileSource {
  private final StudioContext context;
  private final Garden garden;
  private final List<Runnable> listeners = new ArrayList<>();
  private OptionalDouble picked = OptionalDouble.empty();

  Section(StudioContext context, Garden garden) {
    this.context = context;
    this.garden = garden;
  }

  void register(List<Registration> registrations) {
    garden.listen(() -> {
      picked = OptionalDouble.empty();
      changed();
    });
    registrations.add(context.profile("path-section", this));
  }

  @Override
  public List<Line> lines() {
    return garden.selected().stream().map(path -> run("Surface", path, path)).toList();
  }

  @Override
  public List<Band> bands() {
    return garden.selected().stream()
        .map(path -> {
          var top = run("Paving", path, path).points();
          var bottom = top.stream().map(p -> new Point(p.distance(), p.height() - 1)).toList();
          return new Band("Paving", top, bottom, "cad-plan-write");
        })
        .toList();
  }

  @Override
  public List<Marker> markers() {
    var found = new ArrayList<Marker>();
    garden.selected().ifPresent(path -> {
      for (var other : garden.paths()) {
        var box = other.box();
        if (other.equals(path) || !Crossings.crosses(flat(path.box()), flat(box))) continue;
        double middle = (box.min().x() + box.max().x() + 1) / 2.0 - path.box().min().x();
        boolean level = box.min().y() == path.box().min().y();
        found.add(
            new Marker(
                other.name(),
                middle,
                path.box().min().y() + 1,
                Math.max(box.min().y(), path.box().min().y()) + 1,
                other.name(),
                level ? MarkerState.WARNING : MarkerState.NORMAL,
                Optional.of(box)));
      }
    });
    return found;
  }

  @Override
  public Optional<String> element() {
    return garden.selected().map(Garden.Path::name);
  }

  @Override
  public OptionalDouble selectedAt() {
    return picked;
  }

  @Override
  public void picked(Pick pick) {
    picked = OptionalDouble.of(pick.distance());
    changed();
  }

  @Override
  public Registration listen(Runnable changed) {
    listeners.add(changed);
    return () -> listeners.remove(changed);
  }

  private void changed() {
    List.copyOf(listeners).forEach(Runnable::run);
  }

  private static Line run(String label, Garden.Path along, Garden.Path path) {
    double start = path.box().min().x() - along.box().min().x();
    double end = path.box().max().x() + 1 - along.box().min().x();
    double top = path.box().min().y() + 1;
    return new Line(label, List.of(new Point(start, top), new Point(end, top)));
  }

  private static Jobs.Box flat(Jobs.Box box) {
    return new Jobs.Box(
        new Jobs.Cell(box.min().x(), 0, box.min().z()),
        new Jobs.Cell(box.max().x(), 0, box.max().z()));
  }
}
