const colorGrid = ["#e8e8e8","#ace4e4","#5ac8c8","#dfb0d6","#a5add3","#5698b9","#be64ac","#8c62aa","#3b4994"]
//3x3 colors grid
const levels = ["low", "middle", "high"];
//tooltip
const money = d3.format("$,.0f");
const Numfmt = d3.format(",");
//formatting 

const mapWidth = 975, mapHeight = 610;

const colorGridBox = 30;

let housingColumn = "housing_1p0c";
let selected = null;

//https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all
Promise.all([
  d3.csv("CleanedData.csv", d => ({
    abbr: d.Abbr,
    name: d.State,
    population: +d.Population_2023,
    homeless: +d.homeless,
    rate: +d.rate,
    income: +d.median_income,
    housing_1p0c: +d.housing_1p0c,
    housing_2p0c: +d.housing_2p0c,
    housing_2p2c: +d.housing_2p2c,
    housing_2p4c: +d.housing_2p4c
  })),
  d3.json("https://cdn.jsdelivr.net/npm/us-atlas@3/states-albers-10m.json")
]).then(([data, us]) => {
  console.table(data); //data check 
  draw(data, us); //draw the map
});

function draw(data, us) {
  const nameLookup = new Map(data.map(d => [d.name, d]));
  const states = topojson.feature(us, us.objects.states).features
    .filter(f => nameLookup.has(f.properties.name)); //only keep states that have data
  const path = d3.geoPath(); //create a path generator for the SVG map

  const mapSvg = d3.select("#map").append("svg") //create the SVG element for the map
    .attr("viewBox", [0, 0, mapWidth, mapHeight])
    .attr("width", mapWidth)
    .style("max-width", "100%")
    .style("height", "auto");

    //https://d3js.org/d3-selection/joining
  const statePaths = mapSvg.append("g").selectAll("path")
    .data(states, f => f.properties.name)
    .join("path")
      .attr("class", "state")
      .attr("d", path);

      //https://observablehq.com/@d3/quantile-choropleth
      //https://d3js.org/d3-scale/quantile
  const x = d3.scaleQuantile().domain(data.map(d => d.rate)).range([0, 1, 2]);
  const y = d3.scaleQuantile().range([0, 1, 2]); //scale for housing cost

  const classOf = d => [x(d.rate), y(d[housingColumn])];
  const colorOf = d => { const [a, b] = classOf(d); return colorGrid[a * 3 + b]; };

  const legendSvg = d3.select("#legend").append("svg").attr("width", 230).attr("height", 200);
  const legend = legendSvg.append("g")
    .attr("transform", `translate(115, 90) rotate(-45) translate(-45, -45)`);

    // Create the color grid for the legend
  const ColorGridSVG = legend.selectAll("rect")
    .data(
      [[0, 0], [0, 1], [0, 2],
      [1, 0], [1, 1], [1, 2],
      [2, 0], [2, 1], [2, 2]]
    )
    .join("rect")
      .attr("class", "colorGridBox")
      .attr("x", ([a, b]) => b * colorGridBox)
      .attr("y", ([a, b]) => (2 - a) * colorGridBox)
      .attr("width", colorGridBox)
      .attr("height", colorGridBox)
      .attr("fill", ([a, b]) => colorGrid[a * 3 + b]);

      // Legend labels for the color grid
  legend.append("text")
    .attr("x",45).attr("y", 106)
    .attr("text-anchor", "middle").attr("font-size", 12).attr("font-weight", 600)
    .text("Housing cost -->");
  legend.append("text")
    .attr("transform", `translate(-15,45) rotate(90)`)
    .attr("text-anchor", "middle").attr("font-size", 12).attr("font-weight", 600)
    .text("<-- Homelessness");

  const tooltip = d3.select("#tooltip");

  function render() {
    y.domain(data.map(d => d[housingColumn]));

    statePaths
      .classed("selected", f => nameLookup.get(f.properties.name) === selected)
      .on("mouseenter", (event, f) => {
        const currentState = nameLookup.get(f.properties.name);
        const [a, b] = classOf(currentState);
        d3.select(event.currentTarget).classed("hovered", true).raise();
        tooltip.style("opacity", 1).html(
          `<strong>${currentState.name}</strong><br>
           ${currentState.rate.toFixed(1)} homeless per 10,000 (${levels[a]})<br>
           Housing Cost: ${money(currentState[housingColumn])}/yr (${levels[b]})<br>
           ${Numfmt(currentState.homeless)} homeless people counted`);
      })
      .on("mousemove", event => {
        tooltip.style("left", event.pageX + 12 + "px")
               .style("top", event.pageY - 28 + "px");
      })
      .on("mouseleave", event => {
        d3.select(event.currentTarget).classed("hovered", false);
        tooltip.style("opacity", 0);
      })
      .on("click", (event, f) => {
        const d = nameLookup.get(f.properties.name);
        selected = (selected === d) ? null : d;
        render();
      })
      .transition().duration(750)
        .attr("fill", f => colorOf(nameLookup.get(f.properties.name)));

    statePaths.filter(".selected").raise();

    ColorGridSVG.classed("selected", ([a, b]) => {
      if (!selected) return false;
      const [sa, sb] = classOf(selected);
      return a === sa && b === sb;
    });

    d3.select("#detail-title").text(selected ? selected.name : "");
    if (selected) {
      const [a, b] = classOf(selected);
      const rateRank = data.filter(d => d.rate > selected.rate).length + 1;
      const costRank = data.filter(d => d[housingColumn] > selected[housingColumn]).length + 1;
      d3.select("#detail").html(
        `${levels[a][0].toUpperCase() + levels[a].slice(1)} homelessness, ${levels[b]} housing cost<br>
         ${selected.rate.toFixed(1)} homeless per 10,000 (rank ${rateRank} of ${data.length})<br>
         Housing Cost: ${money(selected[housingColumn])}/yr (rank ${costRank} of ${data.length})<br>
         ${Numfmt(selected.homeless)} homeless people counted<br>
         Median family income: ${money(selected.income)}`);
    } else {
      d3.select("#detail").html("");
    }
  }

  d3.select("#housingColumn").on("change", event => {
    housingColumn = event.target.value;
    render();
  });

  render();
}
