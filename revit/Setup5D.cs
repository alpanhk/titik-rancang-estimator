using Autodesk.Revit.DB;
using Autodesk.Revit.UI;
using Autodesk.Revit.Attributes;
using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Reflection;

namespace TitikRancang.Revit;

[Transaction(TransactionMode.Manual)]
public sealed class Setup5D:IExternalCommand
{
 internal static readonly string[] Names="ClassCode Assembly Specification FinishInside FinishOutside Zone Building WBS Exclude Notes".Split(' ').Select(n=>"TR_"+n).ToArray();
 internal static Guid Id(int i)=>new("582dbae7-a670-4811-9d2f-5335778151"+i.ToString("00",System.Globalization.CultureInfo.InvariantCulture));
 internal static string Read(Element? e,int i)=>e?.get_Parameter(Id(i))?.AsString()?.Trim()??"";
 static int[] Missing(Document d){
 var present=new HashSet<int>();
 var iter=d.ParameterBindings.ForwardIterator();
 while(iter.MoveNext()){
 var def=(InternalDefinition)iter.Key;
 int i=Array.FindIndex(Names,n=>n.Equals(def.Name,StringComparison.OrdinalIgnoreCase));
 var shared=d.GetElement(def.Id) as SharedParameterElement;
 int byId=shared==null?-1:Array.FindIndex(Names,n=>Id(Array.IndexOf(Names,n))==shared.GuidValue);
 if(i<0&&byId<0)continue;
 if(i!=byId||!present.Add(i)||(iter.Current is TypeBinding)!=(i<5)||!def.GetDataType().Equals(i==8?SpecTypeId.Boolean.YesNo:SpecTypeId.String.Text))throw new Exception("Konflik parameter "+def.Name+". Periksa GUID, jenis dan ikatan. Tidak ada perubahan.");
 }
 return Enumerable.Range(0,Names.Length).Where(i=>!present.Contains(i)).ToArray();
 }
 public static int Install(Document d,string path){
 var missing=Missing(d);
 if(missing.Length==0)return 0;
 var app=d.Application;var old=app.SharedParametersFilename;
 using var tx=new Transaction(d,"Titik Rancang • Parameter 5D");
 tx.Start();
 try{
 app.SharedParametersFilename=path;
 var group=app.OpenSharedParameterFile()?.Groups.get_Item("Titik Rancang 5D")??throw new Exception("Definisi 5D tidak ditemukan.");
 foreach(int i in missing){
 var def=group.Definitions.get_Item(Names[i]) as ExternalDefinition;
 if(def==null||def.GUID!=Id(i)||!def.GetDataType().Equals(i==8?SpecTypeId.Boolean.YesNo:SpecTypeId.String.Text))throw new Exception("Definisi tidak sesuai "+Names[i]);
 var cats=app.Create.NewCategorySet();
 foreach(var key in ModelScan.Categories.Keys){
 if((i==3||i==4)&&key!=BuiltInCategory.OST_Walls)continue;
 var cat=Category.GetCategory(d,key);
 if(cat!=null&&cat.AllowsBoundParameters)cats.Insert(cat);
 }
 Binding b=i<5?app.Create.NewTypeBinding(cats):app.Create.NewInstanceBinding(cats);
 if(cats.Size==0||!d.ParameterBindings.Insert(def,b,GroupTypeId.Data))throw new Exception("Gagal memasang "+Names[i]);
 }
 }finally{app.SharedParametersFilename=old;}
 if(tx.Commit()!=TransactionStatus.Committed)throw new Exception("Pemasangan dibatalkan.");
 return missing.Length;
 }
 public Result Execute(ExternalCommandData data,ref string message,ElementSet elements){
 try{
 var d=data.Application.ActiveUIDocument.Document;
 if(d.IsFamilyDocument||d.IsReadOnly)throw new Exception("Buka proyek yang dapat diedit.");
 var ids=Missing(d);
 if(ids.Length==0){TaskDialog.Show("Titik Rancang","Semua identitas parameter terpasang. Ikatan kategori lama dipertahankan.");return Result.Succeeded;}
 var q=new TaskDialog("Titik Rancang"){MainInstruction="Tambahkan "+ids.Length+" parameter ke "+d.Title+"?",MainContent=string.Join("\n",ids.Select(i=>Names[i]+(i<5?" • Type":" • Instance")))+"\n\nKategori pengukuran yang mendukung parameter. Finishing khusus Walls. Nilai dan ikatan lama dipertahankan. Proyek tidak disimpan otomatis.",CommonButtons=TaskDialogCommonButtons.Yes|TaskDialogCommonButtons.No,DefaultButton=TaskDialogResult.No};
 if(q.Show()!=TaskDialogResult.Yes)return Result.Cancelled;
 var n=Install(d,Path.Combine(Path.GetDirectoryName(typeof(Setup5D).Assembly.Location)!,"TR-5D-Parameters.txt"));
 TaskDialog.Show("Titik Rancang",n+" parameter ditambahkan. Gunakan Properties atau Edit Type dan periksa sebelum menyimpan.");
 return Result.Succeeded;
 }catch(Exception e){message=e.Message;return Result.Failed;}
 }
}

[Transaction(TransactionMode.Manual)]
public sealed class Fill5D:IExternalCommand{
 public Result Execute(ExternalCommandData data,ref string message,ElementSet elements){
 try{
 var u=data.Application.ActiveUIDocument;var d=u.Document;
 var selected=u.Selection.GetElementIds().Select(id=>d.GetElement(id)).Where(e=>e!=null).ToList();
 if(selected.Count==0){TaskDialog.Show("Titik Rancang","Pilih elemen pada model utama terlebih dahulu.");return Result.Cancelled;}
 var q=new TaskDialog("Isi data 5D"){MainInstruction="Isi nilai kosong pada pilihan",CommonButtons=TaskDialogCommonButtons.Cancel};
 q.AddCommandLink(TaskDialogCommandLinkId.CommandLink1,"Zona • TR_Zone");
 q.AddCommandLink(TaskDialogCommandLinkId.CommandLink2,"Gedung • TR_Building");
 q.AddCommandLink(TaskDialogCommandLinkId.CommandLink3,"Paket pekerjaan • TR_WBS");
 int i=q.Show() switch{TaskDialogResult.CommandLink1=>5,TaskDialogResult.CommandLink2=>6,TaskDialogResult.CommandLink3=>7,_=>-1};
 if(i<0)return Result.Cancelled;
 var pars=selected.Select(e=>e.get_Parameter(Setup5D.Id(i))).Where(p=>p!=null&&!p.IsReadOnly&&string.IsNullOrWhiteSpace(p.AsString())).ToList();
 if(pars.Count==0){TaskDialog.Show("Titik Rancang","Tidak ada kolom kosong yang dapat diisi. Periksa parameter dan pilihan.");return Result.Cancelled;}
 string value=Microsoft.VisualBasic.Interaction.InputBox("Nilai baru untuk "+Setup5D.Names[i],"Titik Rancang").Trim();
 if(value.Length==0)return Result.Cancelled;
 var dialog=new TaskDialog("Titik Rancang"){MainInstruction=Setup5D.Names[i]+" = "+value,MainContent=d.Title+" • "+pars.Count+" elemen akan diisi, "+(selected.Count-pars.Count)+" dilewati. Lanjutkan?",CommonButtons=TaskDialogCommonButtons.Yes|TaskDialogCommonButtons.No,DefaultButton=TaskDialogResult.No};
 if(dialog.Show()!=TaskDialogResult.Yes)return Result.Cancelled;
 using var t=new Transaction(d,"Isi "+Setup5D.Names[i]);t.Start();
 foreach(var p in pars)if(!p.Set(value))throw new Exception("Nilai gagal ditulis.");
 return t.Commit()==TransactionStatus.Committed?Result.Succeeded:Result.Cancelled;
 }catch(Exception ex){message=ex.Message;return Result.Failed;}
 }
}
