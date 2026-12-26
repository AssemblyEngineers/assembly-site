package paths.studio;

import java.util.ArrayList;
import java.util.List;
import org.assemblyengine.studio.api.*;

public final class PathsStudio implements StudioModule {
  private final List<Registration> registrations = new ArrayList<>();

  @Override
  public void start(StudioContext context) {
    var garden = new Garden(context);
    var panel = new Panel(context, garden);
    panel.register(registrations);
    new Crossings(context, garden).register(registrations);
    new Section(context, garden).register(registrations);
    new Solving(context, garden, panel::status).register(registrations);
    garden.register(registrations);
  }

  @Override
  public void close() {
    registrations.reversed().forEach(Registration::close);
    registrations.clear();
  }
}
