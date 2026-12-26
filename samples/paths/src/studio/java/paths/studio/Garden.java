package paths.studio;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;
import org.assemblyengine.studio.api.*;

/** The selected path, and the other paths in its design file. */
final class Garden {
  record Path(String name, String file, String text, Jobs.Box box) {}

  private static final String CORNER = "\\[(-?\\d+), (-?\\d+), (-?\\d+)\\]";
  private static final Pattern PATH =
      Pattern.compile(
          "path (\\w+) \\{\\s*at = \\{ min = " + CORNER + " max = " + CORNER + " \\}\\s*\\}");

  private final StudioContext context;
  private final List<Runnable> listeners = new ArrayList<>();
  private List<Path> paths = List.of();
  private String problem = "";
  private Registration reading = () -> {};

  Garden(StudioContext context) {
    this.context = context;
  }

  void register(List<Registration> registrations) {
    registrations.add(context.selection().listen(selected -> read()));
    registrations.add(context.siteFiles().listenDesignChanges(this::read));
    registrations.add(() -> reading.close());
    read();
  }

  /** Reads the file in the background, then tells the listeners. */
  private void read() {
    reading.close();
    var file = element().flatMap(Workspace.Element::file);
    if (file.isEmpty()) {
      publish(List.of(), "");
      return;
    }
    SiteFiles files = context.siteFiles();
    reading =
        context.background().submit(
            () -> parse(file.get(), files.readDesignText(file.get(), 1_000_000)),
            found -> publish(found, ""),
            failure -> publish(List.of(), "Couldn’t read " + file.get() + "."));
  }

  private static List<Path> parse(String file, String text) {
    return PATH.matcher(text).results().map(match -> {
      long[] at = new long[6];
      for (int i = 0; i < 6; i++) at[i] = Long.parseLong(match.group(i + 2));
      var min = new Jobs.Cell(at[0], at[1], at[2]);
      var max = new Jobs.Cell(at[3], at[4], at[5]);
      return new Path(match.group(1), file, text, new Jobs.Box(min, max));
    }).toList();
  }

  private void publish(List<Path> found, String problem) {
    paths = found;
    this.problem = problem;
    listeners.forEach(Runnable::run);
  }

  void listen(Runnable listener) {
    listeners.add(listener);
  }

  List<Path> paths() {
    return paths;
  }

  String problem() {
    return problem;
  }

  Optional<Path> selected() {
    return element().flatMap(element ->
        paths.stream().filter(path -> path.name().equals(element.id())).findFirst());
  }

  private Optional<Workspace.Element> element() {
    var elements = context.selection().current().elements();
    return elements.size() == 1 ? Optional.of(elements.getFirst()) : Optional.empty();
  }
}
