namespace Aether.SharedKernel.FileServices.Abstraction;

public interface IFileExportStrategyFactory<T>
{
    IFileExportStrategy<T> GetStrategy(FileType fileType);
}